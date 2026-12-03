param([Parameter(Mandatory=$true,Position=0)][ValidateSet('check','login','session','audit','preview-check','retest-plan','report-check','audit-readiness','preview-browser-check','retest','interactive')][string]$Command,[Parameter(Position=1)][string]$Project,[Parameter(Position=2)][string]$Scope,[string]$Report,[string]$PreviewState,[string]$PreviewLink,[string]$AccountsFile,[ValidateSet(1,2)][int]$AccountNumber=1,[string]$MissionFile,[string]$RunContext,[string]$AttestationFile,[string]$BypassVault)
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false); $OutputEncoding=[Text.UTF8Encoding]::new($false)
if ($RunContext -and $Command -cnotin 'audit','audit-readiness','report-check') { throw 'run_context_requires_automatic_audit' }
if ($Project -ceq 'restok' -and $Command -cnotin 'audit','audit-readiness','report-check') {
  throw 'Restok aceita apenas audit, audit-readiness e report-check.'
}
switch($Command){
  'preview-browser-check' {
    if (!$Project -or ([bool]$PreviewState -eq [bool]$PreviewLink) -or ($AccountsFile -and !$PreviewLink)) { throw 'Informe o projeto e apenas um estado ou um link dedicado ao Preview.' }
    $ready=& (Join-Path $PSScriptRoot 'audit-readiness.ps1') -Project $Project -Scope 'smoke'
    if ('isolamento_das_integracoes_da_build' -in $ready.blockers) {
      throw 'Comprove o isolamento das integrações antes de abrir o Preview.'
    }
    if ($PreviewLink) {
      $probeOutput = @(& (Join-Path $PSScriptRoot 'login-codex.ps1') -CheckShareLink -OpenPreview -PreviewState $PreviewLink -PreviewOrigin $ready.deployment -AccountsFile $AccountsFile)
      $probeOutput
      $probe = $probeOutput | Select-Object -Last 1 | ConvertFrom-Json
      if ($probe.anonymous -ne 302 -or $probe.shared -ne 307 -or $probe.clean -ne 200 -or
          $probe.browser.status -ne 200) { throw 'A sonda não comprovou o acesso restrito.' }
      if ($AccountsFile -and (@($probe.browser.logins).Count -ne 2 -or
          @($probe.browser.logins | Where-Object { $_.passed -ne $true }).Count)) {
        throw 'A sonda não comprovou autenticação com as duas contas fictícias.'
      }
      $configPath = Join-Path $PSScriptRoot "projects/$Project/config.json"
      $config = Get-Content -Raw -LiteralPath $configPath | ConvertFrom-Json
      if ($config.commit -cne $ready.commit -or $config.deployment -cne $ready.deployment) {
        throw 'O cadastro de build mudou durante a verificação.'
      }
      $config.previewAccess = 'verified'
      if ($AccountsFile) { $config.syntheticAccounts = 'verified' }
      $config | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $configPath -Encoding utf8
    } else {
      & (Join-Path $PSScriptRoot 'login-codex.ps1') -PreviewState $PreviewState -PreviewOrigin $ready.deployment
    }
  }
  'audit-readiness' {
    if (!$Project -or !$Scope) { throw 'Informe projeto e escopo da auditoria.' }
    & (Join-Path $PSScriptRoot 'audit-readiness.ps1') -Project $Project -Scope $Scope -RunContext $RunContext -AttestationFile $AttestationFile | ConvertTo-Json
  }
  'report-check' {
    if (!$Project -or !$Report) { throw 'Informe o projeto e o diretório do relatório.' }
    & (Join-Path $PSScriptRoot 'validate-report.ps1') -Project $Project -Report $Report -RunContext $RunContext -AttestationFile $AttestationFile
  }
  'retest' {
    if (!$Project -or !$Scope -or !$Report -or !$MissionFile) {
      throw 'Informe projeto, cenário, relatório anterior e missão revisada.'
    }
    $plan = & (Join-Path $PSScriptRoot 'retest-plan.ps1') -Project $Project -Scenario $Scope -Report $Report
    $plan
    & (Join-Path $PSScriptRoot 'session.ps1') -Project $Project -Scope regression -PreviewLink $PreviewLink -AccountsFile $AccountsFile -AccountNumber $AccountNumber -MissionFile $MissionFile -RunContext $RunContext -AttestationFile $AttestationFile -BypassVault $BypassVault
  }
  'retest-plan' {
    if (!$Project -or !$Scope -or !$Report) { throw 'Informe projeto, ID do cenário e caminho do relatório anterior.' }
    & (Join-Path $PSScriptRoot 'retest-plan.ps1') -Project $Project -Scenario $Scope -Report $Report
  }
  'preview-check' {
    if ($Project -cnotmatch '^[a-z][a-z0-9-]{0,39}$') { throw 'Identificador de projeto inválido.' }
    $config = Get-Content -Raw -LiteralPath (Join-Path $PSScriptRoot "projects/$Project/config.json") | ConvertFrom-Json
    $uri = [uri]$config.deployment
    if ($config.project -cne $Project -or $config.environment -cne 'preview' -or
        $config.commit -cnotmatch '^[0-9a-f]{40}$' -or !$uri.IsAbsoluteUri -or $uri.Scheme -cne 'https' -or
        !$uri.IsDefaultPort -or $uri.UserInfo -or $uri.Query -or $uri.Fragment -or
        $uri.Host -in $config.forbiddenHosts) { throw 'Configuração fora do escopo do Preview.' }
    & (Join-Path $PSScriptRoot 'verify-tls-prototype.ps1') -Preview -PreviewHost $uri.Host
  }
  'session' { & (Join-Path $PSScriptRoot 'session.ps1') -Project $Project }
  'interactive' {
    if (!$Project -or !$Scope -or $Scope -ceq 'synthetic') { throw 'Informe projeto e escopo reais.' }
    & (Join-Path $PSScriptRoot 'session.ps1') -Project $Project -Scope $Scope -PreviewLink $PreviewLink -AccountsFile $AccountsFile -AccountNumber $AccountNumber -MissionFile $MissionFile -Interactive
  }
  'audit' {
    if (!$Scope -or $Scope -ceq 'synthetic') { throw 'Informe um escopo de auditoria.' }
    & (Join-Path $PSScriptRoot 'session.ps1') -Project $Project -Scope $Scope -PreviewLink $PreviewLink -AccountsFile $AccountsFile -AccountNumber $AccountNumber -MissionFile $MissionFile -RunContext $RunContext -AttestationFile $AttestationFile -BypassVault $BypassVault
  }
  'check' {
    & (Join-Path $PSScriptRoot 'verify-offline.ps1')
    & (Join-Path $PSScriptRoot 'verify-filesystem.ps1')
    & (Join-Path $PSScriptRoot 'verify-tls-prototype.ps1') -Browser
    & (Join-Path $PSScriptRoot 'verify-tls-prototype.ps1') -Combined
    & (Join-Path $PSScriptRoot 'login-codex.ps1') -Verify
    Write-Host 'Verificações de infraestrutura concluídas. Consulte audit-readiness para a build cadastrada.'
  }
  'login' { & (Join-Path $PSScriptRoot 'login-codex.ps1') }
}






