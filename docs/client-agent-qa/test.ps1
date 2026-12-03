$ErrorActionPreference='Stop'
$staged = Join-Path $PSScriptRoot 'staged'
$temp = Join-Path $PSScriptRoot ('restok-qa-test-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $temp | Out-Null
function Assert-Blocked([scriptblock]$Action, [string]$Expected) {
  try { & $Action | Out-Null } catch {
    if ($_.Exception.Message -like "*$Expected*") { return }
    throw
  }
  throw "Expected: $Expected"
}
try {
  $qa = Join-Path $staged 'qa.ps1'
  $absence = & $qa audit-readiness restok smoke | ConvertFrom-Json
  if ($absence.status -cne 'bloqueado') { throw 'missing approval gate' }
  Assert-Blocked { & $qa audit restok smoke -AccountsFile 'file-must-not-be-read' } 'baseline_restok_pendente'
  Assert-Blocked { & $qa interactive restok smoke } 'aceita apenas'
  $approval = Join-Path $temp 'baseline.json'
  $buildFile = Join-Path $temp 'build.json'
  $origin = 'https://restok-test.example.net/'
  $baseline = @{
    schema=1; project='restok'; environment='preview'; enabled=$true; access='unprotected'
    backendOrigin='https://gweynnnjcqafkhpynmrx.supabase.co'; frontendOrigins=@($origin,'https://restok.vercel.app/')
    fixtureHousehold='Casa Fictícia'; approvedBy='Operador sintético'; evidence='Fixture de teste'
  }
  $build = @{schema=1;project='restok';environment='preview';deployment=$origin;commit=('a'*40);identity='response-header';evidence='Fixture de publicação'}
  $baseline | ConvertTo-Json | Set-Content -Encoding utf8NoBOM $approval
  $build | ConvertTo-Json | Set-Content -Encoding utf8NoBOM $buildFile
  $ready = & $qa audit-readiness restok smoke -RunContext $buildFile -AttestationFile $approval | ConvertFrom-Json
  if ($ready.status -cne 'pronto_para_tentar' -or $ready.commit -cne $build.commit -or $ready.deployment -cne $origin) {
    throw 'valid context'
  }
  foreach ($url in 'https://different.example.net/','https://restok.vercel.app/','https://restok-test.example.net/?key=mock','https://restok-test.example.net:8443/') {
    $build.deployment = $url
    $build | ConvertTo-Json | Set-Content -Encoding utf8NoBOM $buildFile
    Assert-Blocked { & $qa audit-readiness restok smoke -RunContext $buildFile -AttestationFile $approval } 'publicacao_restok_fora_do_escopo'
  }
  $build.deployment = $origin
  $build | ConvertTo-Json | Set-Content -Encoding utf8NoBOM $buildFile
  $baseline.enabled = $false
  $baseline | ConvertTo-Json | Set-Content -Encoding utf8NoBOM $approval
  Assert-Blocked { & $qa audit restok smoke -RunContext $buildFile -AttestationFile $approval -AccountsFile 'file-must-not-be-read' } 'baseline_restok_invalida_ou_revogada'

  # Run the unmodified lock implementation against a temporary state directory.
  $lockSource = (Get-Content -Raw (Join-Path $staged 'qa-automation-common.ps1')).Replace('D:\Gabriel\ClientAgentQA-state', $temp)
  . ([scriptblock]::Create($lockSource))
  $lock = Enter-QAAuthLock
  try { Assert-Blocked { Enter-QAAuthLock } 'qa_auth_volume_busy' } finally { $lock.Dispose() }
  (Enter-QAAuthLock).Dispose()
  if ((Get-Content -Raw -Encoding utf8 $approval) -cnotmatch 'Casa Fictícia') { throw 'UTF-8 round trip' }
  'Passou: prontidão, aprovação/revogação, origens, produção, identidade, lock e UTF-8.'
} finally {
  Get-ChildItem -LiteralPath $temp -File | Remove-Item
  Remove-Item -LiteralPath $temp
}


