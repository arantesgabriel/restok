param([switch]$Verify,[string]$SessionOutput,[string]$ProjectRoot,[switch]$CheckGatewayFailure,[string]$PreviewState,[string]$PreviewOrigin,[switch]$CheckShareLink,[switch]$OpenPreview,[string]$AccountsFile,[string]$AuditScope,[string]$AuditLink,[ValidateSet(1,2)][int]$AccountNumber=1,[string]$MissionFile,[switch]$Interactive,[string]$RunContext,[string]$AttestationFile,[string]$BypassVault,[switch]$Restok)
$ErrorActionPreference='Stop'
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false); $OutputEncoding=[Text.UTF8Encoding]::new($false)
. (Join-Path $PSScriptRoot 'qa-automation-common.ps1')
$authLock=Enter-QAAuthLock
try {
if (!$SessionOutput -and !$CheckGatewayFailure -and !$PreviewState) {
& (Join-Path $PSScriptRoot 'verify-tls-prototype.ps1')
& (Join-Path $PSScriptRoot 'verify-guard-ip.ps1')
& (Join-Path $PSScriptRoot 'verify-host-loopback.ps1')
}
$docker='C:\Users\Gabriel\AppData\Local\Programs\DockerDesktop\resources\bin\docker.exe'
$volume='client-agent-qa-codex-auth'
$id=[guid]::NewGuid().ToString('N').Substring(0,10)
$inside="caqaai-$id"; $mid="caqaam-$id"; $outside="caqaao-$id"; $guard="caqaag-$id"; $tls="caqaat-$id"
$image='mitmproxy/mitmproxy:12.3.1@sha256:e2f810b6e618258dd4980716da143c4a8de0edcb3243264baea398e2185bbbfb'
$root=$PSScriptRoot
$allowed='chatgpt.com,auth.openai.com'
if ($PreviewState) {
  $target=[uri]$PreviewOrigin
  if (!$target.IsAbsoluteUri -or $target.Scheme -cne 'https' -or !$target.IsDefaultPort -or
      $target.AbsolutePath -cne '/' -or $target.UserInfo -or $target.Query -or $target.Fragment -or
      $target.Host -cnotmatch '^(?:[a-z0-9][a-z0-9-]*\.)+[a-z]{2,}$') { throw 'Origem inválida para a checagem.' }
  $stateItem=Get-Item -LiteralPath $PreviewState
  if ($stateItem.PSIsContainer -or $stateItem.Length -gt 65536 -or
      ($stateItem.Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'Arquivo de estado inválido.' }
  $allowed=$target.Host
}
if ($AuditScope) {
  if (!$SessionOutput -or !$ProjectRoot -or (!$AuditLink -and !$RunContext -and !$Restok) -or !$AccountsFile -or $PreviewState) {
    throw 'Entradas de auditoria incompletas.'
  }
  $auditTarget = [uri]$PreviewOrigin
  if (!$auditTarget.IsAbsoluteUri -or $auditTarget.Scheme -cne 'https' -or !$auditTarget.IsDefaultPort -or
      $auditTarget.AbsolutePath -cne '/' -or $auditTarget.UserInfo -or $auditTarget.Query -or $auditTarget.Fragment -or
      $auditTarget.Host -cnotmatch '^(?:[a-z0-9][a-z0-9-]*\.)+[a-z]{2,}$') {
    throw 'Origem de auditoria inválida.'
  }
  $auditMounts = @()
  if ($Restok) {
    $restokConfig = Get-QAContext 'restok' $RunContext $AttestationFile
    if ($restokConfig.blockers.Count -or $AuditScope -cnotin $restokConfig.scopes -or $Interactive -or
        $restokConfig.deployment -cne $auditTarget.AbsoluteUri -or $AuditLink -or $BypassVault) {
      throw 'restok_readiness_gate'
    }
    $restokBackend = ([uri]$restokConfig.backendOrigin).Host
    $ProjectRoot = Join-Path $PSScriptRoot 'projects/restok'
    $MissionFile = Join-Path $ProjectRoot "$AuditScope.md"
    $restokRun = Join-Path $SessionOutput 'run-config.json'
    Write-QAAtomicJson $restokRun $restokConfig
    $allowed += ',' + $restokBackend
  } elseif ($RunContext) {
    $automaticConfig=Get-QAContext 'loti' $RunContext $AttestationFile
    if ($AuditScope -cne 'smoke' -or $Interactive -or !$BypassVault -or
        $automaticConfig.integrationIsolation -cne 'verified' -or
        $automaticConfig.deployment -cne $auditTarget.AbsoluteUri) { throw 'automatic_readiness_gate' }
    # No private input is mounted into the agent. Bootstrap is a separate process/container.
    $effectiveConfig=Join-Path $SessionOutput 'run-config.json'
    Write-QAAtomicJson $effectiveConfig $automaticConfig
    $auditMounts += @('--mount', "type=bind,src=$effectiveConfig,dst=/qa/project/config.json,readonly")
  } else {
    foreach ($inputFile in @(
      @{ path = $AuditLink; limit = 65536; target = '/qa/preview-link.txt' },
      @{ path = $AccountsFile; limit = 16384; target = '/qa/accounts.json' }
    )) {
      $item = Get-Item -LiteralPath $inputFile.path
      if ($item.PSIsContainer -or !$item.Length -or $item.Length -gt $inputFile.limit -or
          ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'Entrada privada inv�lida.' }
      $auditMounts += @('--mount', "type=bind,src=$($item.FullName),dst=$($inputFile.target),readonly")
    }
  }
  if ($MissionFile) {
    $missionItem = Get-Item -LiteralPath $MissionFile
    if ($missionItem.PSIsContainer -or !$missionItem.Length -or $missionItem.Length -gt 16384 -or
        ($missionItem.Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'Missão inválida.' }
    $auditMounts += @('--mount', "type=bind,src=$($missionItem.FullName),dst=/qa/mission.md,readonly")
  }
  $allowed += ',' + $auditTarget.Host
}
if ($CheckShareLink -or ($AuditScope -and !$RunContext)) {
  $linkPath = if ($AuditScope) { $AuditLink } else { $stateItem.FullName }
  $expected = if ($AuditScope) { $auditTarget } else { $target }
  $share = $null
  if (!$expected -or ![uri]::TryCreate((Get-Content -LiteralPath $linkPath -Raw).Trim(),
      [UriKind]::Absolute, [ref]$share) -or
      $share.Scheme -cne 'https' -or !$share.IsDefaultPort -or $share.IdnHost -cne $expected.IdnHost -or
      $share.AbsolutePath -cne $expected.AbsolutePath -or !$share.Query -or
      $share.UserInfo -or $share.Fragment) {
    throw 'O link privado deve corresponder à URL fixa do deployment cadastrado.'
  }
}
if (!$CheckGatewayFailure -and !$PreviewState) {
  $exists = & $docker volume ls --filter "name=^${volume}$" --format '{{.Name}}'
  if ($LASTEXITCODE -or $exists -notcontains $volume) {
    throw 'Volume dedicado indisponível; verifique o Docker e o login.'
  }
}
$caDir=Join-Path $root "evidence\login-ca-$id"; New-Item -ItemType Directory -Path $caDir -ErrorAction Stop | Out-Null
$policyStageArgs=@()
if($RunContext -or $Restok){
  $policyStage=Join-Path $caDir 'stage.txt'
  [IO.File]::WriteAllText($policyStage,'bootstrap',[Text.Encoding]::ASCII)
  $policyStageArgs=@('--env',"QA_READ_ONLY_HOST=$($auditTarget.Host)",'--mount',"type=bind,src=$policyStage,dst=/control/stage.txt,readonly")
  if ($Restok) { $policyStageArgs += @('--env',"QA_RESTOK_BACKEND=$restokBackend") }
}
try {
  & $docker network create --internal $inside | Out-Null; if($LASTEXITCODE){throw 'rede interna'}
  & $docker network create --internal $mid | Out-Null; if($LASTEXITCODE){throw 'rede intermediária'}
  & $docker network create $outside | Out-Null; if($LASTEXITCODE){throw 'rede externa'}
  $guardFile=Join-Path $root 'gateway-prototype.cjs'
  & $docker run -d --name $guard --network $outside --log-driver none --read-only --cap-drop ALL --security-opt no-new-privileges --pids-limit 64 --memory 256m --cpus 0.5 --tmpfs /tmp:rw,nosuid,nodev,size=64m --env "TEST_ALLOWED_HOSTS=$allowed" --mount "type=bind,src=$guardFile,dst=/tmp/gateway.cjs,readonly" client-agent-qa:phase1 node /tmp/gateway.cjs | Out-Null
  if($LASTEXITCODE){throw 'gateway'}
  & $docker network connect --alias guard $mid $guard; if($LASTEXITCODE){throw 'conexão gateway'}
  $policy=Join-Path $root 'tls-policy-prototype.py'
  & $docker run -d --name $tls --network $mid --user 1000:1000 --log-driver none --read-only --cap-drop ALL --security-opt no-new-privileges --pids-limit 128 --memory 512m --cpus 1 --tmpfs /tmp:rw,nosuid,nodev,size=128m --env "TEST_ALLOWED_HOSTS=$allowed" @policyStageArgs --mount "type=bind,src=$policy,dst=/tmp/policy.py,readonly" --entrypoint mitmdump $image --listen-host 0.0.0.0 --listen-port 8080 --mode 'upstream:http://guard:8080' --set confdir=/tmp/mitm --set connection_strategy=lazy --set upstream_cert=false --set rawtcp=false --set http3=false --set flow_detail=0 --set termlog_verbosity=error --set ssl_insecure=false -s /tmp/policy.py | Out-Null
  if($LASTEXITCODE){throw 'proxy TLS'}
  & $docker network connect --alias tlsproxy $inside $tls; if($LASTEXITCODE){throw 'conexão proxy'}
  $ready=$false
  for($i=0;$i -lt 20;$i++){& $docker exec $tls test -r /tmp/mitm/mitmproxy-ca-cert.pem 2>$null; if($LASTEXITCODE -eq 0){$ready=$true;break};Start-Sleep -Seconds 2}
  if(!$ready){throw 'CA temporária indisponível'}
  $cert=Join-Path $caDir 'public-ca.pem'; $pem=& $docker exec $tls cat /tmp/mitm/mitmproxy-ca-cert.pem
  if($LASTEXITCODE){throw 'leitura da CA pública falhou'}; $pem | Set-Content -LiteralPath $cert -Encoding ascii
  if ($RunContext -or $Restok) {
    $sessionVolume="caqa-session-$id"
    $bootstrapName="caqa-bootstrap-$id"
    if (!$Restok) {
      $accountsItem=Get-Item -LiteralPath $AccountsFile
      if($accountsItem.PSIsContainer -or !$accountsItem.Length -or $accountsItem.Length -gt 16384 -or
         ($accountsItem.Attributes -band [IO.FileAttributes]::ReparsePoint)){throw 'invalid_accounts_file'}
    }
    & $docker volume create $sessionVolume | Out-Null
    if($LASTEXITCODE){throw 'session_volume_failed'}
    # Default image user is queried without reading any authentication data.
    $bootstrapUid=& $docker run --rm --network none --read-only --cap-drop ALL --security-opt no-new-privileges client-agent-qa:phase1 id -u
    if($LASTEXITCODE -or $bootstrapUid -notmatch '^[1-9][0-9]*$'){throw 'bootstrap_uid_failed'}
    & $docker run --rm --network none --read-only --user 0:0 --cap-drop ALL --cap-add CHOWN --security-opt no-new-privileges --mount "type=volume,src=$sessionVolume,dst=/state" client-agent-qa:phase1 sh -ec "chmod 700 /state; chown ${bootstrapUid}:${bootstrapUid} /state"
    if($LASTEXITCODE){throw 'session_permissions_failed'}
    if ($Restok) {
      $restokBootstrap = @('run','--rm','--init','--name',$bootstrapName,'--network',$inside,'--log-driver','none',
        '--read-only','--cap-drop','ALL','--security-opt','no-new-privileges','--security-opt',"seccomp=$(Join-Path $root 'seccomp-chromium.json')",
        '--memory','2g','--cpus','2','--pids-limit','256','--shm-size','512m','--tmpfs','/tmp:rw,nosuid,nodev,size=512m',
        '--env','HOME=/tmp/qa-browser','--env','NODE_EXTRA_CA_CERTS=/qa/ca.pem',
        '--mount',"type=bind,src=$cert,dst=/qa/ca.pem,readonly",
        '--mount',"type=bind,src=$(Join-Path $root 'restok-bootstrap.cjs'),dst=/qa/bootstrap.cjs,readonly",
        '--mount',"type=bind,src=$restokRun,dst=/qa/restok-run.json,readonly",
        '--mount',"type=volume,src=$sessionVolume,dst=/state,readonly")
      $restokEntry = @('client-agent-qa:phase1','bash','-euc',
        'umask 077; mkdir -p "$HOME/.pki/nssdb"; certutil -N --empty-password -d "sql:$HOME/.pki/nssdb"; certutil -A -d "sql:$HOME/.pki/nssdb" -n "QA temporary CA" -t "C,," -i /qa/ca.pem; exec timeout --kill-after=5s 90s node /qa/bootstrap.cjs "$1"','restok-bootstrap')
      if ($restokConfig.access -ceq 'vercel-share') {
        $accessVault = Join-Path 'D:\Gabriel\ClientAgentQA-restok-private' 'preview-share.dpapi'
        $accessSecret = Read-QASecret $accessVault
        try {
          $accessArgs = @('run','-i') + $restokBootstrap[1..($restokBootstrap.Count - 2)] +
            @("type=volume,src=$sessionVolume,dst=/state")
          $accessSecret | & $docker @accessArgs @restokEntry before
        } finally { $accessSecret = $null }
      } else {
        & $docker @restokBootstrap @restokEntry before
      }
      if ($LASTEXITCODE) { throw 'restok_build_identity_before_failed' }

      $accountsItem = Get-Item -LiteralPath $AccountsFile
      $privateRoot = 'D:\Gabriel\ClientAgentQA-restok-private'
      if ($accountsItem.DirectoryName -ine $privateRoot -or $accountsItem.Name -cne 'accounts.dpapi' -or
          ((Get-Item -LiteralPath $privateRoot).Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'invalid_restok_vault_location' }
      $payload = Read-QASecret $accountsItem.FullName
      try {
        $loginArgs = @('run','-i') + $restokBootstrap[1..($restokBootstrap.Count - 2)] +
          @("type=volume,src=$sessionVolume,dst=/state")
        $payload | & $docker @loginArgs @restokEntry login
        if ($LASTEXITCODE) { throw 'restok_bootstrap_blocked' }
      } finally { $payload = $null }
      $auditMounts += @('--env',"QA_RESTOK_BACKEND=$restokBackend",'--env','QA_RESTOK_MANUAL=1',
        '--mount',"type=bind,src=$restokRun,dst=/qa/project/config.json,readonly")
    } else {
    $bootstrapArgs=@('run','--rm','-i','--init','--name',$bootstrapName,'--network',$inside,'--log-driver','none',
      '--read-only','--cap-drop','ALL','--security-opt','no-new-privileges','--security-opt',"seccomp=$(Join-Path $root 'seccomp-chromium.json')",
      '--memory','2g','--cpus','2','--pids-limit','256','--shm-size','512m','--tmpfs','/tmp:rw,nosuid,nodev,size=512m',
      '--env','HOME=/tmp/qa-browser','--env',"QA_PREVIEW_ORIGIN=$($auditTarget.AbsoluteUri)", '--env','NODE_EXTRA_CA_CERTS=/qa/ca.pem',
      '--mount',"type=bind,src=$cert,dst=/qa/ca.pem,readonly",
      '--mount',"type=bind,src=$(Join-Path $root 'automatic-bootstrap.cjs'),dst=/qa/bootstrap.cjs,readonly",
      '--mount',"type=bind,src=$(Join-Path $root 'preview-link-check.cjs'),dst=/qa/preview-link-check.cjs,readonly",
      '--mount',"type=bind,src=$($accountsItem.FullName),dst=/qa/accounts.json,readonly",
      '--mount',"type=volume,src=$sessionVolume,dst=/state",'client-agent-qa:phase1','bash','-euc',
      'umask 077; mkdir -p "$HOME/.pki/nssdb"; certutil -N --empty-password -d "sql:$HOME/.pki/nssdb"; certutil -A -d "sql:$HOME/.pki/nssdb" -n "QA temporary CA" -t "C,," -i /qa/ca.pem; exec node /qa/bootstrap.cjs')
    $secret=Read-QASecret $BypassVault
    try {
      $payload=@{bypass=$secret}|ConvertTo-Json -Compress
      $payload | & $docker @bootstrapArgs
      if($LASTEXITCODE){throw 'automatic_bootstrap_blocked'}
    } finally {$secret=$null;$payload=$null}
    }
    [IO.File]::WriteAllText($policyStage,'read-only',[Text.Encoding]::ASCII)
    $auditMounts += @('--mount',"type=volume,src=$sessionVolume,dst=/session,readonly",'--env','QA_AUTOMATIC_READ_ONLY=1',
      '--mount',"type=bind,src=$(Join-Path $root 'read-only-check.cjs'),dst=/qa/read-only-check.cjs,readonly")
  }
  if ($PreviewState -and $CheckShareLink) {
    $probe=Join-Path $root 'preview-link-check.cjs'
    $profile=Join-Path $root 'seccomp-chromium.json'
    $browserFlag=[int][bool]$OpenPreview
    $accountsMount=@()
    if ($AccountsFile) {
      if (!$OpenPreview) { throw 'Contas só podem ser montadas para o smoke no Chromium.' }
      $accountsItem=Get-Item -LiteralPath $AccountsFile
      if ($accountsItem.PSIsContainer -or $accountsItem.Length -gt 16384 -or
          ($accountsItem.Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'Arquivo de contas inválido.' }
      $accountsMount=@('--mount',"type=bind,src=$($accountsItem.FullName),dst=/qa/accounts.json,readonly")
    }
    & $docker run --rm --init --network $inside --log-driver none --read-only --cap-drop ALL --security-opt no-new-privileges --security-opt "seccomp=$profile" --memory 2g --cpus 2 --pids-limit 256 --shm-size 512m --tmpfs /tmp:rw,nosuid,nodev,size=512m --env HOME=/tmp/qa-browser --env "QA_OPEN_PREVIEW=$browserFlag" --env "QA_PREVIEW_ORIGIN=$PreviewOrigin" --env NODE_EXTRA_CA_CERTS=/qa/ca.pem --mount "type=bind,src=$cert,dst=/qa/ca.pem,readonly" --mount "type=bind,src=$probe,dst=/qa/check.cjs,readonly" --mount "type=bind,src=$($stateItem.FullName),dst=/qa/preview-link.txt,readonly" @accountsMount client-agent-qa:phase1 bash -euc 'if [ "$QA_OPEN_PREVIEW" = 1 ]; then mkdir -p "$HOME/.pki/nssdb"; certutil -N --empty-password -d "sql:$HOME/.pki/nssdb"; certutil -A -d "sql:$HOME/.pki/nssdb" -n "QA temporary CA" -t "C,," -i /qa/ca.pem; fi; exec node /qa/check.cjs'
    if ($LASTEXITCODE) { throw 'A checagem de navegação ou de login não passou no Docker.' }
    return
  }
  if ($PreviewState) {
    $probe=Join-Path $root 'audit-browser-preflight.cjs'
    $profile=Join-Path $root 'seccomp-chromium.json'
    & $docker run --rm --init --network $inside --log-driver none --read-only --cap-drop ALL --security-opt no-new-privileges --security-opt "seccomp=$profile" --memory 2g --cpus 2 --pids-limit 256 --shm-size 512m --tmpfs /tmp:rw,nosuid,nodev,size=512m --env HOME=/tmp/qa-browser --env "QA_PREVIEW_ORIGIN=$PreviewOrigin" --mount "type=bind,src=$cert,dst=/tmp/qa-ca.pem,readonly" --mount "type=bind,src=$probe,dst=/qa/preflight.cjs,readonly" --mount "type=bind,src=$($stateItem.FullName),dst=/qa/preview-state.json,readonly" client-agent-qa:phase1 bash -euc 'mkdir -p "$HOME/.pki/nssdb"; certutil -N --empty-password -d "sql:$HOME/.pki/nssdb"; certutil -A -d "sql:$HOME/.pki/nssdb" -n "QA temporary CA" -t "C,," -i /tmp/qa-ca.pem; node /qa/preflight.cjs'
    if ($LASTEXITCODE) { throw 'O navegador isolado não validou o acesso ao Preview.' }
    return
  }
  $test=Join-Path $root 'codex-transport-test.cjs'
  & $docker run --rm --network $inside --read-only --cap-drop ALL --security-opt no-new-privileges --memory 256m --pids-limit 64 --tmpfs /tmp:rw,nosuid,nodev,size=64m --mount "type=bind,src=$cert,dst=/tmp/test-ca.pem,readonly" --mount "type=bind,src=$test,dst=/tmp/test.cjs,readonly" client-agent-qa:phase1 node /tmp/test.cjs
  if($LASTEXITCODE){throw 'Serviços do Codex indisponíveis através do proxy'}
  if ($CheckGatewayFailure) {
    & $docker stop --time 5 $guard | Out-Null
    if ($LASTEXITCODE) { throw 'Não foi possível interromper o gateway temporário.' }
    $running = & $docker inspect $guard --format '{{.State.Running}}'
    if ($LASTEXITCODE -or $running -cne 'false') { throw 'A interrupção do gateway não foi confirmada.' }
    $probe = & $docker run --rm --network $inside --log-driver none --read-only --cap-drop ALL --security-opt no-new-privileges --memory 256m --pids-limit 64 --tmpfs /tmp:rw,nosuid,nodev,size=64m --env TEST_TARGETS=chatgpt.com --mount "type=bind,src=$cert,dst=/tmp/test-ca.pem,readonly" --mount "type=bind,src=$test,dst=/tmp/test.cjs,readonly" client-agent-qa:phase1 node /tmp/test.cjs
    $probeCode = $LASTEXITCODE
    $result = $probe | Out-String | ConvertFrom-Json
    if ($probeCode -ne 1 -or $result.host -cne 'chatgpt.com' -or ($result.status -and $result.status -ne '502')) {
      throw 'A falha de transporte esperada não foi demonstrada.'
    }
    [ordered]@{ gatewayStopped = $true; upstreamBlocked = $true; transport = $result } |
      ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $caDir 'gateway-failure.json') -Encoding utf8
    Write-Host "Resultado: $caDir\gateway-failure.json"
    return
  }
  $common=@('run','--rm','-i','--init','--network',$inside,'--log-driver','none','--read-only','--cap-drop','ALL','--security-opt','no-new-privileges','--security-opt',"seccomp=$(Join-Path $root 'seccomp-chromium.json')",'--memory','2g','--cpus','2','--pids-limit','256','--shm-size','512m','--tmpfs','/tmp:rw,nosuid,nodev,size=512m','--env','HOME=/tmp','--env','CODEX_HOME=/auth','--env','CODEX_CA_CERTIFICATE=/tmp/qa-ca.pem','--env','HTTPS_PROXY=http://tlsproxy:8080','--env','HTTP_PROXY=http://tlsproxy:8080','--env','NO_PROXY=','--mount',"type=volume,src=$volume,dst=/auth",'--mount',"type=bind,src=$cert,dst=/tmp/qa-ca.pem,readonly",'client-agent-qa:phase1')
  if ($SessionOutput) {
    if (!$ProjectRoot) { throw 'Caminho do projeto ausente' }
    $networks = & $docker inspect $guard --format '{{json .NetworkSettings.Networks}}' | ConvertFrom-Json -AsHashtable
    if ($LASTEXITCODE -or !$networks[$mid].IPAddress) { throw 'IP do gateway isolado indisponível' }
    $session = $common[0..($common.Length - 2)]
    if ($AuditScope) {
      $session += $auditMounts + @(
        '--env',"QA_AUDIT_SCOPE=$AuditScope", "--env", "QA_ACCOUNT_NUMBER=$AccountNumber",
        '--env',"QA_PREVIEW_ORIGIN=$($auditTarget.AbsoluteUri)",
        '--mount',"type=bind,src=$(Join-Path $root 'preview-link-check.cjs'),dst=/qa/preview-link-check.cjs,readonly",
        '--mount',"type=bind,src=$(Join-Path $root 'audit-report-schema.json'),dst=/qa/audit-report-schema.json,readonly"
      )
    }
    if ($Restok -and $AuditScope -ceq 'compra-ui') {
      $session += @('--mount',"type=bind,src=$(Join-Path $root 'restok-compra-capture.cjs'),dst=/qa/compra-capture.cjs,readonly")
    }
    $session += @(
      '--env',"QA_GATEWAY_IP=$($networks[$mid].IPAddress)",
      '--workdir','/qa',
      '--mount',"type=bind,src=$(Join-Path $root 'AGENTS.md'),dst=/qa/AGENTS.md,readonly",
      '--mount',"type=bind,src=$ProjectRoot,dst=/qa/project,readonly",
      '--mount',"type=bind,src=$(Join-Path $root 'session.sh'),dst=/qa/session.sh,readonly",
      '--mount',"type=bind,src=$(Join-Path $root 'session-network.cjs'),dst=/qa/session-network.cjs,readonly",
      '--mount',$(if ($Restok) { "type=bind,src=$SessionOutput,dst=/output,readonly" } else { "type=bind,src=$SessionOutput,dst=/output" }),
      'client-agent-qa:phase1'
    )
    if ($Interactive) {
      $session = @($session[0], '--tty', '--env', 'QA_INTERACTIVE=1') + $session[1..($session.Count - 1)]
    }
    if ($Restok) {
      $restokAgent = "caqa-restok-$id"
      $session = @('run','--name',$restokAgent) + @($session[1..($session.Count - 1)] | Where-Object { $_ -cne '-i' })
    }
    & $docker @session bash /qa/session.sh
    if ($LASTEXITCODE) { throw "Sessão do Codex falhou com código $LASTEXITCODE" }
    if ($Restok) {
      & $docker @restokBootstrap @restokEntry after
      if ($LASTEXITCODE) { throw 'restok_build_identity_after_failed' }
    }
  } elseif($Verify){
    & $docker @common codex login status
    if($LASTEXITCODE){throw 'Credenciais dedicadas não estão autenticadas'}
    & $docker @common codex exec --ephemeral --ignore-user-config --skip-git-repo-check --sandbox read-only --color never -C /tmp 'Responda somente OK. Não execute comandos.'
    if($LASTEXITCODE){throw "Teste de resposta do Codex falhou com código $LASTEXITCODE"}
  } else {
    Write-Host 'Iniciando login independente; use somente o site e o código fornecidos pelo Codex.'
    & $docker @common codex login --device-auth
    if($LASTEXITCODE){throw "Codex login falhou com código $LASTEXITCODE"}
  }
} finally {
  if ($restokAgent) { & $docker rm -f $restokAgent 2>$null | Out-Null }
  if ($bootstrapName) { & $docker rm -f $bootstrapName 2>$null | Out-Null }
  & $docker rm -f $tls $guard 2>$null | Out-Null
  if ($sessionVolume) { & $docker volume rm $sessionVolume 2>$null | Out-Null }
  & $docker network rm $inside $mid $outside 2>$null | Out-Null
}






} finally { $authLock.Dispose() }
