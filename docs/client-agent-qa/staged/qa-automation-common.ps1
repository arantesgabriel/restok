$ErrorActionPreference = 'Stop'

function Write-QAAtomicJson([string]$Path, $Value) {
  $temp = "$Path.$([guid]::NewGuid().ToString('N')).tmp"
  try {
    [IO.File]::WriteAllText($temp, ($Value | ConvertTo-Json -Depth 24), [Text.UTF8Encoding]::new($false))
    [IO.File]::Move($temp, $Path, $true)
  } finally { if (Test-Path -LiteralPath $temp) { Remove-Item -LiteralPath $temp } }
}

function Add-QADiscovery($State, $Run, [bool]$ExplicitSelection) {
  Assert-QARun $Run
  if (!$ExplicitSelection -and [DateTimeOffset]$Run.updated_at -le [DateTimeOffset]$State.baseline) { return }
  $key="arantesgabriel/loti/$($Run.id)/$($Run.run_attempt)"
  if(!$State.entries.Contains($key)){
    $State.entries[$key]=@{runId=[string]$Run.id;runAttempt=[string]$Run.run_attempt;commitSha=$Run.head_sha;
      status='pending';attempts=0;discoveredAt=[DateTimeOffset]::UtcNow.ToString('o');nextAttemptAt=$null}
  }
}

function Recover-QAEntry($Entry) {
  if($Entry.status -ceq 'running'){
    $Entry.status='interrupted_requires_review';$Entry.reason='audit_may_have_started'
  }
}

function Set-QAFailure($Entry, [string]$Code) {
  if($Code -ceq 'qa_auth_volume_busy'){
    $Entry.status='transient_failure';$Entry.reason=$Code
    $Entry.nextAttemptAt=[DateTimeOffset]::UtcNow.AddMinutes(1).ToString('o')
  }elseif($Entry.status -ceq 'running'){
    $Entry.status='interrupted_requires_review';$Entry.reason='audit_failed_review_required'
  }elseif($Code -cin 'artifact_expired','artifact_unavailable_or_expired'){
    $Entry.status='artifact_expired_blocked';$Entry.reason=$Code
  }elseif($Code -cin 'github_read_unavailable','artifact_download_unavailable','docker_unavailable'){
    $Entry.attempts++;$Entry.status='transient_failure';$Entry.reason=$Code
    $Entry.nextAttemptAt=[DateTimeOffset]::UtcNow.AddSeconds([Math]::Min(3600,30*[Math]::Pow(2,$Entry.attempts))).ToString('o')
  }elseif($Code -ceq 'artifact_download_auth_required'){
    $Entry.status='readiness_blocked';$Entry.reason=$Code
  }else{
    $Entry.status='readiness_blocked';$Entry.reason='validation_or_readiness_failed'
  }
}

function Test-QADocker([string]$Docker) {
  $start=[Diagnostics.ProcessStartInfo]::new()
  $start.FileName=$Docker
  $start.ArgumentList.Add('info');$start.ArgumentList.Add('--format');$start.ArgumentList.Add('{{.ServerVersion}}')
  $start.UseShellExecute=$false;$start.CreateNoWindow=$true
  $start.RedirectStandardOutput=$true;$start.RedirectStandardError=$true
  $process=[Diagnostics.Process]::new();$process.StartInfo=$start
  try {
    if(!$process.Start()){return $false}
    if(!$process.WaitForExit(20000)){$process.Kill($true);$process.WaitForExit();return $false}
    $process.ExitCode -eq 0
  }catch{return $false}finally{$process.Dispose()}
}

function Read-QABoundedJson([string]$Path, [int]$Limit = 65536) {
  $item = Get-Item -LiteralPath $Path
  if ($item.PSIsContainer -or $item.Length -gt $Limit -or !$item.Length -or
      ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'invalid_json_file' }
  Get-Content -Raw -LiteralPath $item.FullName | ConvertFrom-Json -AsHashtable -DateKind String
}

function Test-QAPreviewUrl([string]$Url) {
  # Match raw text as well as parsed URI: .NET normalizes explicit :443 and dot paths.
  if ($Url -cnotmatch '^https://loti-[a-z0-9]+-arantesgabriels-projects\.vercel\.app/?$') {
    throw 'invalid_preview_url'
  }
  ([uri]$Url).AbsoluteUri
}

function Assert-QARun($Run) {
  if ($Run.repository.full_name -cne 'arantesgabriel/loti' -or
      [string]$Run.workflow_id -cne '391678999' -or $Run.name -cne 'Loti - CI/CD' -or
      $Run.path -cne '.github/workflows/migrations.yml' -or $Run.head_branch -cne 'dev' -or
      $Run.event -cne 'push' -or $Run.status -cne 'completed' -or $Run.conclusion -cne 'success' -or
      [string]$Run.id -cnotmatch '^[1-9][0-9]{0,19}$' -or
      [string]$Run.run_attempt -cnotmatch '^[1-9][0-9]{0,5}$' -or
      $Run.head_sha -cnotmatch '^[0-9a-f]{40}$') { throw 'incompatible_run' }
}

function Assert-QAManifest($Data, $Run) {
  Assert-QARun $Run
  $keys = @('schema','deployUrl','deploymentId','commitSha','branch','repository','runId','runAttempt')
  if ($Data.Count -ne $keys.Count -or @($Data.Keys | Where-Object { $_ -cnotin $keys }).Count -or
      $Data.schema -ne 1 -or $Data.schema -is [string] -or
      $Data.repository -cne 'arantesgabriel/loti' -or $Data.branch -cne 'dev' -or
      $Data.commitSha -cne $Run.head_sha -or $Data.runId -isnot [string] -or
      $Data.runId -cne [string]$Run.id -or $Data.runAttempt -isnot [string] -or
      $Data.runAttempt -cne [string]$Run.run_attempt -or
      $Data.deploymentId -cnotmatch '^dpl_[A-Za-z0-9]{1,100}$') { throw 'incompatible_manifest' }
  $Data.deployUrl = Test-QAPreviewUrl $Data.deployUrl
}

function Assert-QAArtifact($Artifact, $Run) {
  Assert-QARun $Run
  if ($Artifact.name -cne "loti-qa-preview-$($Run.id)-$($Run.run_attempt)" -or
      $Artifact.workflow_run.id -ne $Run.id -or $Artifact.workflow_run.head_sha -cne $Run.head_sha -or
      $Artifact.workflow_run.head_branch -cne 'dev' -or $Artifact.size_in_bytes -gt 1048576) {
    throw 'artifact_identity_mismatch'
  }
  if ($Artifact.expired -or [DateTimeOffset]$Artifact.expires_at -le [DateTimeOffset]::UtcNow) {
    throw 'artifact_expired'
  }
}

function Read-QAArchive([string]$Path,[string]$Digest) {
  if ($Digest -cnotmatch '^sha256:[a-f0-9]{64}$' -or
      ('sha256:'+(Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant()) -cne $Digest) {
    throw 'artifact_digest_mismatch'
  }
  $zip=[IO.Compression.ZipFile]::OpenRead($Path)
  try {
    if($zip.Entries.Count -ne 1 -or $zip.Entries[0].FullName -cne 'qa-preview.json' -or
        $zip.Entries[0].Length -gt 16384 -or $zip.Entries[0].Length -lt 2){throw 'invalid_artifact_archive'}
    $reader=[IO.StreamReader]::new($zip.Entries[0].Open())
    try {
      $chars=[char[]]::new(16385)
      $count=$reader.ReadBlock($chars,0,$chars.Length)
      if($count -gt 16384 -or !$reader.EndOfStream){throw 'manifest_decompression_limit'}
      [string]::new($chars,0,$count) | ConvertFrom-Json -AsHashtable -DateKind String
    }finally{$reader.Dispose()}
  }finally{$zip.Dispose()}
}

function Enter-QAAuthLock {
  # File sharing is enforced across Windows sessions, including manual launchers.
  $lockRoot='D:\Gabriel\ClientAgentQA-state'
  New-Item -ItemType Directory -Path $lockRoot -Force | Out-Null
  try { [IO.File]::Open((Join-Path $lockRoot 'auth-volume.lock'), 'OpenOrCreate', 'ReadWrite', 'None') }
  catch { throw 'qa_auth_volume_busy' }
}

function Read-QASecret([string]$Path) {
  $item = Get-Item -LiteralPath $Path
  if ($item.PSIsContainer -or !$item.Length -or $item.Length -gt 32768 -or
      ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'invalid_vault' }
  $secure = (Get-Content -Raw -LiteralPath $Path).Trim() | ConvertTo-SecureString
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr); $secure.Dispose() }
}

function Get-QAContext([string]$Project, [string]$ContextFile, [string]$AttestationFile) {
  $config = Read-QABoundedJson (Join-Path $PSScriptRoot "projects/$Project/config.json")
  if ($Project -ceq 'restok') {
    . (Join-Path $PSScriptRoot 'restok-context.ps1')
    return Get-RestokContext $config $ContextFile $AttestationFile
  }
  if (!$ContextFile) { return $config }
  $context = Read-QABoundedJson $ContextFile
  if ($context.schema -ne 1 -or $context.repository -cne 'arantesgabriel/loti' -or
      $context.branch -cne 'dev' -or $context.scope -cne 'smoke' -or
      $context.mutationPolicy -cne 'read-only' -or $context.commitSha -cnotmatch '^[0-9a-f]{40}$' -or
      $context.runId -cnotmatch '^[1-9][0-9]{0,19}$' -or
      $context.runAttempt -cnotmatch '^[1-9][0-9]{0,5}$' -or
      $context.deploymentId -cnotmatch '^dpl_[A-Za-z0-9]{1,100}$') { throw 'invalid_run_context' }
  $config.deployment = Test-QAPreviewUrl $context.deployUrl
  $config.commit = $context.commitSha
  $config.previewAccess = 'pending'
  $config.syntheticAccounts = 'pending'
  $config.integrationIsolation = 'pending'
  $config.runContext = $context
  if ($AttestationFile) {
    $attestation = Read-QABoundedJson $AttestationFile
    if ($attestation.schema -eq 2) {
      # The operator approved the DEV environment, not a single deployment.
      # Run/artifact/SHA/deployment identity is still validated independently by the host.
      if ($attestation.kind -cne 'dev-environment-baseline' -or
          $attestation.enabled -isnot [bool] -or !$attestation.enabled -or
          $attestation.repository -cne 'arantesgabriel/loti' -or
          $attestation.branch -cne 'dev' -or $attestation.environment -cne 'preview' -or
          [string]$attestation.workflowId -cne '391678999' -or
          $attestation.workflowPath -cne '.github/workflows/migrations.yml' -or
          $attestation.workflowName -cne 'Loti - CI/CD' -or
          !$attestation.operator -or !$attestation.configurationEvidence -or !$attestation.approvedAt) {
        throw 'invalid_or_revoked_dev_baseline'
      }
    } elseif ($attestation.schema -eq 1) {
      # Keep explicit deployment attestations readable for historical reports/manual use.
      foreach ($key in 'repository','branch','commitSha','runId','runAttempt','deploymentId','deployUrl') {
        if ($attestation[$key] -cne $context[$key]) { throw 'attestation_identity_mismatch' }
      }
      if (!$attestation.operator -or !$attestation.configurationEvidence -or
          ([DateTimeOffset]$attestation.expiresAt) -le [DateTimeOffset]::UtcNow -or
          ([DateTimeOffset]$attestation.expiresAt) -gt [DateTimeOffset]::UtcNow.AddDays(7)) {
        throw 'invalid_or_expired_attestation'
      }
    } else { throw 'unsupported_environment_approval' }
    foreach ($integration in 'turso','r2','email') {
      if ($attestation.integrations[$integration].isolated -ne $true -or
          !$attestation.integrations[$integration].evidence -or
          !$attestation.integrations[$integration].devResourceIdentity) { throw 'incomplete_integration_attestation' }
    }
    $config.integrationIsolation = 'verified'
    $config.attestation = $attestation
  }
  $config
}
