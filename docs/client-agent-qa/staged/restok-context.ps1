function Get-RestokContext($config, [string]$ContextFile, [string]$BaselineFile) {
  $config | Add-Member -NotePropertyName blockers -NotePropertyValue @()
  if (!$ContextFile) { $config.blockers += 'identidade_da_publicacao_pendente' }
  if (!$BaselineFile) { $config.blockers += 'baseline_restok_pendente' }
  if ($config.blockers.Count) { return $config }

  $baseline = Read-QABoundedJson $BaselineFile
  if ($baseline.schema -ne 1 -or $baseline.project -cne 'restok' -or $baseline.environment -cne 'preview' -or
      $baseline.enabled -isnot [bool] -or !$baseline.enabled -or $baseline.access -cnotin 'unprotected','vercel-share' -or
      $baseline.backendOrigin -cne $config.backendOrigin -or
      $baseline.frontendOrigins -isnot [array] -or !$baseline.frontendOrigins.Count -or
      [string]::IsNullOrWhiteSpace($baseline.fixtureHousehold) -or
      [string]::IsNullOrWhiteSpace($baseline.evidence) -or [string]::IsNullOrWhiteSpace($baseline.approvedBy)) {
    throw 'baseline_restok_invalida_ou_revogada'
  }
  $build = Read-QABoundedJson $ContextFile
  $uri = $null
  if ($build.schema -ne 1 -or $build.project -cne 'restok' -or $build.environment -cne 'preview' -or
      $build.commit -cnotmatch '^[0-9a-f]{40}$' -or $build.identity -cnotin 'response-header','immutable-vercel' -or
      [string]::IsNullOrWhiteSpace($build.evidence) -or
      ![uri]::TryCreate($build.deployment, [UriKind]::Absolute, [ref]$uri) -or
      $uri.Scheme -cne 'https' -or !$uri.IsDefaultPort -or $uri.AbsolutePath -cne '/' -or
      $uri.UserInfo -or $uri.Query -or $uri.Fragment -or $build.deployment -cne $uri.AbsoluteUri -or
      $uri.Host -cnotmatch '^(?:[a-z0-9][a-z0-9-]*\.)+[a-z]{2,}$' -or
      $uri.Host -in $config.forbiddenHosts -or
      $uri.Host -match '(^|\.)(admin|prod|production|supabase|openai|chatgpt)(\.|$)' -or
      $uri.AbsoluteUri -cnotin $baseline.frontendOrigins -or
      ($build.identity -ceq 'immutable-vercel' -and $uri.Host -cnotmatch '^restok-[a-z0-9]+-arantesgabriels-projects\.vercel\.app$')) {
    throw 'publicacao_restok_fora_do_escopo'
  }
  $config | Add-Member -NotePropertyName access -NotePropertyValue $baseline.access
  $config.deployment = $uri.AbsoluteUri
  $config.commit = $build.commit
  $config | Add-Member -NotePropertyName runContext -NotePropertyValue ([ordered]@{
    deployment=$config.deployment; commit=$config.commit; identity=$build.identity; evidence=$build.evidence
  })
  $config | Add-Member -NotePropertyName fixtureHousehold -NotePropertyValue ([string]$baseline.fixtureHousehold)
  return $config
}
