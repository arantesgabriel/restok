param(
  [Parameter(Mandatory)][string]$Project,
  [Parameter(Mandatory)][string]$Scope,
  [string]$RunContext, [string]$AttestationFile
)
$ErrorActionPreference = 'Stop'
if ($Project -cnotmatch '^[a-z][a-z0-9-]{0,39}$') { throw 'Identificador de projeto inválido.' }
$configPath = Join-Path $PSScriptRoot "projects/$Project/config.json"
. (Join-Path $PSScriptRoot 'qa-automation-common.ps1')
$config = Get-QAContext $Project $RunContext $AttestationFile
if (($RunContext -and $Project -cne 'restok' -and $Scope -cne 'smoke') -or $Scope -cnotin $config.scopes) { throw 'Escopo desconhecido.' }
if ($Project -ceq 'restok') {
  return [pscustomobject]@{
    project=$Project; environment='preview'; scope=$Scope; commit=$config.commit; deployment=$config.deployment
    status=if ($config.blockers.Count) { 'bloqueado' } else { 'pronto_para_tentar' }
    blockers=$config.blockers
  }
}
$uri = $null
if ($config.project -cne $Project -or $config.environment -cne 'preview' -or
    $config.commit -cnotmatch '^[0-9a-f]{40}$' -or
    ![uri]::TryCreate($config.deployment, [UriKind]::Absolute, [ref]$uri) -or
    $uri.Scheme -cne 'https' -or !$uri.IsDefaultPort -or $uri.AbsolutePath -cne '/' -or
    $uri.UserInfo -or $uri.Query -or $uri.Fragment -or $uri.Host -in $config.forbiddenHosts) {
  throw 'Configuração fora do escopo do Preview.'
}

$blockers = @(
  if (!$RunContext -and $config.previewAccess -cne 'verified') { 'acesso_independente_ao_preview' }
  if ($config.integrationIsolation -cne 'verified') { 'isolamento_das_integracoes_da_build' }
  if (!$RunContext -and $config.syntheticAccounts -cne 'verified') { 'contas_ficticias_utilizaveis' }

)
[pscustomobject][ordered]@{
  project = $Project
  environment = 'preview'
  scope = $Scope
  commit = $config.commit
  deployment = $config.deployment
  status = if ($blockers.Count) { 'bloqueado' } else { 'pronto_para_tentar' }
  blockers = $blockers
}
