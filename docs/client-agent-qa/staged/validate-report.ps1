param(
  [Parameter(Mandatory)][string]$Project,
  [Parameter(Mandatory)][string]$Report, [string]$RunContext, [string]$AttestationFile
)
$ErrorActionPreference = 'Stop'
if ($Project -cnotmatch '^[a-z][a-z0-9-]{0,39}$') { throw 'Identificador de projeto inválido.' }

. (Join-Path $PSScriptRoot 'qa-automation-common.ps1')
$config = Get-QAContext $Project $RunContext $AttestationFile
$execution = Get-Content -Raw -LiteralPath (Join-Path $Report 'execution.json') | ConvertFrom-Json
$coverage = Get-Content -Raw -LiteralPath (Join-Path $Report 'coverage.json') | ConvertFrom-Json

if ($config.project -cne $Project -or $config.environment -cne 'preview' -or
    $config.commit -cnotmatch '^[0-9a-f]{40}$' -or
    $execution.functionalAudit -isnot [bool] -or !$execution.functionalAudit -or
    $execution.scope -cnotin $config.scopes) { throw 'Execução funcional fora do escopo.' }
foreach ($record in @($execution, $coverage)) {
  if ($record.project -cne $Project -or $record.environment -cne 'preview' -or
      $record.commit -cne $config.commit -or $record.deployment -cne $config.deployment) {
    throw 'A execução e a cobertura devem identificar o Preview cadastrado.'
  }
}
if ($Project -ceq 'restok') {
  $identity = @($execution.diagnostic.identity)
  $bootstrap = @($execution.diagnostic.bootstrap)
  $isolation = Get-Content -Raw -LiteralPath (Join-Path $Report 'isolation.json') | ConvertFrom-Json -AsHashtable
  if ($execution.runContext.commit -cne $config.commit -or
      $execution.runContext.deployment -cne $config.deployment -or
      $execution.runContext.identity -cne $config.runContext.identity -or
      $execution.runContext.evidence -cne $config.runContext.evidence -or
      $execution.diagnostic.navigated -ne $true -or $identity.Count -ne 2 -or
      $identity[0].restokIdentity -cne 'before' -or $identity[1].restokIdentity -cne 'after' -or
      @($identity | Where-Object commit -cne $config.commit).Count -or
      $bootstrap.Count -ne 1 -or $bootstrap[0].login -ne $true -or $bootstrap[0].reload -ne $true -or
      $bootstrap[0].household -ne $true -or $isolation.previewMutationsBlocked -ne $true -or
      $isolation.restokBackendMutationsBlocked -ne $true -or $isolation.restokPrivateInputsAbsent -ne $true -or
      $isolation.Values -contains $false -or $coverage.recommendation -ceq 'aprovar') { throw 'relatorio_restok_sem_prova_suficiente' }
  $requiredIds = if ($execution.scope -ceq 'compra-ui') {
    foreach ($viewport in 'desktop','mobile') {
      $name = "$viewport-01-compra.png"
      if ($name -cnotin $execution.diagnostic.screenshots -or
          !(Test-Path -LiteralPath (Join-Path $Report $name) -PathType Leaf)) {
        throw 'restok_captura_de_viewport_ausente'
      }
    }
    'COMPRA-DESKTOP','COMPRA-MOBILE','COMPRA-ESTADOS'
  } elseif ($execution.scope -ceq 'menus-ui') { 'MENUS-PRODUTOS','MENUS-HISTORICO','MENUS-PESSOAS','MENUS-PERFIL','MENUS-RESPONSIVO' } else { 'RST-AUTH','RST-CASA','RST-NAV' }
  foreach ($id in $requiredIds) {
    if ($id -cnotin $coverage.scenarios.id) { throw 'relatorio_restok_sem_cenario_obrigatorio' }
  }
}
foreach ($name in 'summary.md','bugs.md') {
  if ([string]::IsNullOrWhiteSpace((Get-Content -Raw -LiteralPath (Join-Path $Report $name)))) {
    throw "Relatório vazio: $name"
  }
}
if ($coverage.scenarios -isnot [array] -or !$coverage.scenarios.Count -or $coverage.findings -isnot [array]) {
  throw 'Cobertura exige uma lista não vazia de cenários e uma lista de achados.'
}
if ($coverage.recommendation -cnotin 'aprovar','bloquear','inconclusivo') { throw 'Recomendação inválida.' }
$scenarioIds = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
$findingIds = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
$blockers = [Collections.Generic.List[string]]::new()
foreach ($scenario in $coverage.scenarios) {
  if ($scenario.id -cnotmatch '^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$' -or !$scenarioIds.Add($scenario.id) -or
      $scenario.critical -isnot [bool] -or
      $scenario.status -cnotin 'aprovado','reprovado','inconclusivo','bloqueado','nao_executado' -or
      $scenario.basis -isnot [string] -or [string]::IsNullOrWhiteSpace($scenario.basis)) {
    throw 'Cenário inválido ou duplicado.'
  }
  if ($scenario.critical -and $scenario.status -cne 'aprovado') { $blockers.Add($scenario.id) }
}
foreach ($finding in $coverage.findings) {
  if ($finding.id -cnotmatch '^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$' -or !$findingIds.Add($finding.id) -or
      $finding.confirmed -isnot [bool] -or $finding.severity -cnotin 'P0','P1','P2','P3' -or
      !$scenarioIds.Contains($finding.scenario)) { throw 'Achado inválido, duplicado ou sem cenário correspondente.' }
  if ($finding.confirmed -and $finding.severity -cin 'P0','P1') { $blockers.Add($finding.id) }
}
if ($coverage.recommendation -ceq 'aprovar' -and $blockers.Count) {
  throw ('Recomendação incompatível com bloqueios: ' + ($blockers -join ', '))
}
[ordered]@{
  project = $Project
  commit = $config.commit
  scope = $execution.scope
  scenarioCount = $scenarioIds.Count
  findingCount = $findingIds.Count
  blockers = $blockers.ToArray()
  recommendation = $coverage.recommendation
} | ConvertTo-Json -Depth 4
