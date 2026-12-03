param([Parameter(Mandatory)][string]$Project, [string]$Scope = 'synthetic', [string]$PreviewLink, [string]$AccountsFile, [ValidateSet(1,2)][int]$AccountNumber = 1, [string]$MissionFile, [switch]$Interactive, [string]$RunContext, [string]$AttestationFile, [string]$BypassVault)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false); $OutputEncoding=[Text.UTF8Encoding]::new($false)
if ($Project -cnotmatch '^[a-z][a-z0-9-]{0,39}$') { throw 'Identificador de projeto inválido.' }
$projectRoot = Join-Path $PSScriptRoot "projects/$Project"
. (Join-Path $PSScriptRoot 'qa-automation-common.ps1')
$config = Get-QAContext $Project $RunContext $AttestationFile
if ($config.project -cne $Project -or $config.environment -cne 'preview') {
  throw 'Configuração do projeto inválida.'
}
$restok = $Project -ceq 'restok'
if ($restok -and ($Scope -cnotin $config.scopes -or $Interactive -or $PreviewLink -or $BypassVault -or $MissionFile -or $AccountNumber -ne 1)) {
  throw 'Restok aceita somente missões manuais cadastradas.'
}
if ($Scope -cne 'synthetic') {
  if ($restok) { $MissionFile=Join-Path $projectRoot "$Scope.md" }
  elseif ($RunContext) { $MissionFile=Join-Path $projectRoot 'automatic-smoke.md' }
  $readiness = & (Join-Path $PSScriptRoot 'audit-readiness.ps1') -Project $Project -Scope $Scope -RunContext $RunContext -AttestationFile $AttestationFile
  if ($readiness.blockers.Count) {
    throw ("Auditoria bloqueada para " + $readiness.scope + ": " + ($readiness.blockers -join ", "))
  }
  if ((!$RunContext -and !$PreviewLink) -or ($RunContext -and !$restok -and !$BypassVault) -or !$AccountsFile) { throw 'Informe o link dedicado e as contas fictícias.' }
  $runId = [DateTimeOffset]::UtcNow.ToString('yyyyMMdd-HHmmss') + '-' + [guid]::NewGuid().ToString('N')
  $output = if ($Interactive) {
    Join-Path $PSScriptRoot "evidence/interactive-$runId"
  } else {
    Join-Path $PSScriptRoot "reports/$Project/$runId"
  }
  New-Item -ItemType Directory -Path $output | Out-Null
  if ($Interactive) {
    Write-Host "Evidência de isolamento: $output"
    & (Join-Path $PSScriptRoot 'login-codex.ps1') -SessionOutput $output -ProjectRoot $projectRoot -AuditScope $Scope -AuditLink $PreviewLink -PreviewOrigin $readiness.deployment -AccountsFile $AccountsFile -AccountNumber $AccountNumber -MissionFile $MissionFile -Interactive
    return
  }
  $started = [DateTimeOffset]::UtcNow
  $status = 'bloqueado'
  $diagnostic = $null
  $usage = $null
  try {
    $events = @(& (Join-Path $PSScriptRoot 'login-codex.ps1') -SessionOutput $output -ProjectRoot $projectRoot -AuditScope $Scope -AuditLink $PreviewLink -PreviewOrigin $readiness.deployment -AccountsFile $AccountsFile -AccountNumber $AccountNumber -MissionFile $MissionFile -RunContext $RunContext -AttestationFile $AttestationFile -BypassVault $BypassVault -Restok:$restok)
    $records = @($events | ForEach-Object { if ($_ -is [string] -and $_.StartsWith('{')) { ConvertFrom-Json -InputObject $_ } })
    $items = @($records | Where-Object type -eq 'item.completed' | ForEach-Object item)
    $usage = ($records | Where-Object type -eq 'turn.completed' | Select-Object -Last 1).usage
    $navigation = $items | Where-Object { $_.type -eq 'mcp_tool_call' -and $_.server -eq 'browser' -and
      $_.tool -eq 'browser_navigate' -and $_.status -eq 'completed' }
    $report = ($items | Where-Object type -eq 'agent_message' | Select-Object -Last 1).text
    $diagnostic = [ordered]@{
      navigated = [bool]$navigation
      finalMessagePresent = ![string]::IsNullOrWhiteSpace($report)
      toolCalls = @($items | Where-Object { $_.type -eq 'mcp_tool_call' -and $_.server -eq 'browser' } |
        Select-Object tool,status)
      bootstrap = @($records | Where-Object { $_.anonymous -eq 302 } | Select-Object anonymous,shared,clean,browser)
    }
    if (!$navigation -or !$usage -or [string]::IsNullOrWhiteSpace($report)) { throw 'Sessão MCP sem navegação ou relatório verificável.' }
    $structured = ConvertFrom-Json -InputObject $report
    if ($restok) {
      $verified = @($records | Where-Object { $_.restokIdentity -and $_.commit -ceq $config.commit })
      $bootstrap = @($records | Where-Object { $_.project -ceq 'restok' -and $_.bootstrap -eq $true -and $_.login -eq $true -and $_.reload -eq $true -and $_.household -eq $true })
      if ($verified.Count -ne 2 -or $verified[0].restokIdentity -cne 'before' -or
          $verified[1].restokIdentity -cne 'after' -or $bootstrap.Count -ne 1) { throw 'restok_prova_de_execucao_incompleta' }
      $isolation = @($records | Where-Object restokIsolation)
      if ($isolation.Count -ne 1) { throw 'restok_isolamento_ausente' }
      Write-QAAtomicJson (Join-Path $output 'isolation.json') $isolation[0].restokIsolation
      if ($Scope -ceq 'compra-ui') {
        $screenshots = @($records | Where-Object restokScreenshot)
        $written = @()
        foreach ($shot in $screenshots) {
          if ($shot.restokScreenshot -cnotmatch '^(desktop|mobile)-(01-compra|02-interacao)\.png$' -or
              $shot.png.Length -gt 2796204 -or $shot.restokScreenshot -in $written) { throw 'restok_captura_invalida' }
          $bytes = [Convert]::FromBase64String($shot.png)
          if ($bytes.Length -lt 24 -or [Convert]::ToHexString($bytes[0..7]) -cne '89504E470D0A1A0A') {
            throw 'restok_captura_nao_png'
          }
          [IO.File]::WriteAllBytes((Join-Path $output $shot.restokScreenshot), $bytes)
          $written += $shot.restokScreenshot
        }
        $diagnostic.screenshots = $written
      }
      $diagnostic.identity = @($verified | Select-Object restokIdentity,commit)
      $diagnostic.bootstrap = @($bootstrap | Select-Object login,reload,household)
      if ($structured.recommendation -ceq 'aprovar') { $structured.recommendation = 'inconclusivo' }
    }
    $buildHeader = "# $Project · $Scope" + [Environment]::NewLine +
      "Preview $($readiness.deployment) · commit $($config.commit) · execução $runId" +
      [Environment]::NewLine + [Environment]::NewLine
    ($buildHeader + $structured.summary) | Set-Content -LiteralPath (Join-Path $output 'summary.md') -Encoding utf8
    ($buildHeader + $structured.bugs) | Set-Content -LiteralPath (Join-Path $output 'bugs.md') -Encoding utf8
    [ordered]@{
      project=$Project; environment='preview'; commit=$config.commit; deployment=$readiness.deployment
      recommendation=$structured.recommendation; scenarios=$structured.scenarios; findings=$structured.findings
    } | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath (Join-Path $output 'coverage.json') -Encoding utf8
    $status = 'revisao_pendente'
  } catch {
    if ($restok) {
      $diagnostic = @{ failure = 'Falha durante o launcher, isolamento, identidade ou exportação. Consulte a mensagem do comando.' }
    }
    throw
  } finally {
    $execution = [ordered]@{
      project=$Project; environment='preview'; commit=$config.commit; deployment=$readiness.deployment
      runContext=$config.runContext; scope=$Scope; accountNumber=$AccountNumber; status=$status; functionalAudit=($status -eq 'revisao_pendente')
      started=$started.ToString('o'); finished=[DateTimeOffset]::UtcNow.ToString('o')
      usage=$usage; diagnostic=$diagnostic; playwright='1.64.1'; codex='0.173.0'
    }
    if ($restok) {
      $execution.readiness = $readiness.status
      $execution.limitations = 'Leitura com uma conta e uma casa fictícia. Sem validação de operações de escrita, realtime ou release.'
    }
    $execution | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath (Join-Path $output 'execution.json') -Encoding utf8
    Write-Host "Evidência: $output"
  }
  if ($status -eq 'revisao_pendente') {
    & (Join-Path $PSScriptRoot 'validate-report.ps1') -Project $Project -Report $output -RunContext $RunContext -AttestationFile $AttestationFile
    [ordered]@{reportPath=$output;reportValidated=$true;functionalAudit=$true;commitSha=$config.commit;deployUrl=$config.deployment} | ConvertTo-Json -Compress
  }
  return
}
$output = Join-Path $PSScriptRoot ("evidence/session-" + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $output | Out-Null
$started = [DateTimeOffset]::UtcNow
$result = 'failed'
$checks = [ordered]@{}
$usage = $null
try {
  $events = @(& (Join-Path $PSScriptRoot 'login-codex.ps1') -SessionOutput $output -ProjectRoot $projectRoot)
  $records = @($events | ForEach-Object {
    if ($_ -is [string] -and $_.StartsWith('{')) {
      try { ConvertFrom-Json -InputObject $_ -ErrorAction Stop } catch {}
    }
  })
  $items = @($records | Where-Object type -eq 'item.completed' | ForEach-Object item)
  $mcp = @($items | Where-Object { $_.type -eq 'mcp_tool_call' -and $_.server -eq 'browser' -and $_.status -eq 'completed' })
  $snapshots = Get-ChildItem -LiteralPath $output -Filter '*.yml' -File
  $fixture = $snapshots | Select-String -Pattern 'heading "Fixture QA"' -SimpleMatch
  $screenshots = @(Get-ChildItem -LiteralPath $output -Filter '*.png' -File)
  $context = $items | Where-Object {
    $_.type -eq 'agent_message' -and $_.text -match 'QA-CONTEXTO-CARREGADO'
  }
  $usage = ($records | Where-Object type -eq 'turn.completed' | Select-Object -Last 1).usage
  $checks['fixture'] = [bool]$fixture -and 'browser_navigate' -in $mcp.tool
  $checks['context'] = [bool]$context
  $checks['screenshot'] = $screenshots.Count -gt 0 -and 'browser_take_screenshot' -in $mcp.tool
  if ($checks.Values -contains $false) {
    $toolsUsed = ($items | Where-Object type -eq 'mcp_tool_call' | ForEach-Object {
      $diagnostic = if ($_.status -eq 'failed') {
        $message = [string]$_.error.message
        $message.Substring(0, [Math]::Min(1200, $message.Length))
      }
      "$($_.tool)=$($_.status) $diagnostic"
    }) -join ', '
    throw "Verificações: $($checks | ConvertTo-Json -Compress). MCP observado: $toolsUsed"
  }
  $result = 'passed'
} finally {
  [ordered]@{
    project = $Project
    scope = 'synthetic'
    status = $result
    started = $started.ToString('o')
    finished = [DateTimeOffset]::UtcNow.ToString('o')
    codex = '0.173.0'
    playwright = '1.64.1'
    checks = $checks
    usage = $usage
    functionalAudit = $false
  } | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $output 'execution.json') -Encoding utf8
  Write-Host "Evidência: $output"
}

