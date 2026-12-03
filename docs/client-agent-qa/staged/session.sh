#!/bin/bash
set -euo pipefail
test "$(id -u)" -ne 0
grep -Eq '^NoNewPrivs:[[:space:]]+1$' /proc/self/status
grep -Eq '^CapEff:[[:space:]]+0+$' /proc/self/status
grep -Eq '^Seccomp:[[:space:]]+2$' /proc/self/status
test ! -e /var/run/docker.sock
test ! -e /qa/.git
test -r /qa/AGENTS.md
test ! -w /qa/AGENTS.md
node /qa/session-network.cjs
mkdir -p "$HOME/.pki/nssdb"
certutil -N --empty-password -d "sql:$HOME/.pki/nssdb"
certutil -A -d "sql:$HOME/.pki/nssdb" -n "QA temporary CA" -t 'C,,' -i /tmp/qa-ca.pem
cd /qa
browser_path="$(node -p "require('playwright').chromium.executablePath()")"
test -x "$browser_path"
if [[ -n "${QA_AUDIT_SCOPE:-}" ]]; then
  umask 077
  test -r /qa/project/QA.md
  if [[ "${QA_AUTOMATIC_READ_ONLY:-0}" == 1 ]]; then
    test ! -e /session/access.json
    test ! -e /qa/accounts.json
    test ! -e /qa/preview-link.txt
    test -s /session/state.json
    install -m 600 /session/state.json /tmp/qa-browser-state.json
  else
    test -r /qa/preview-link.txt
    test -r /qa/accounts.json
    export QA_OPEN_PREVIEW=1 QA_BOOTSTRAP_SESSION=1
    export NODE_EXTRA_CA_CERTS=/tmp/qa-ca.pem
    node /qa/preview-link-check.cjs
  fi
  test -s /tmp/qa-browser-state.json
  mkdir -m 700 /tmp/qa-mcp
  commit="$(node -p 'require("/qa/project/config.json").commit')"
  allowed_origins="$QA_PREVIEW_ORIGIN"
  qa_context="O launcher verificou acesso dedicado, conta fictÃ­cia e o cadastro de isolamento aprovado para o Preview fixo do commit $commit. Use essa confirmaÃ§Ã£o do operador como prÃ©-condiÃ§Ã£o de ambiente. Para esta sessÃ£o, opere apenas no espaÃ§o pessoal da conta de QA."
  browser_tools='["browser_navigate","browser_snapshot","browser_click","browser_type","browser_fill_form","browser_press_key","browser_resize","browser_take_screenshot"]'
  if [[ "${QA_RESTOK_MANUAL:-0}" == 1 ]]; then
    allowed_origins="$QA_PREVIEW_ORIGIN;https://$QA_RESTOK_BACKEND"
    qa_context="O bootstrap confirmou o login, o reload e a casa fictÃ­cia. Navegue somente pela interface do frontend e pare se perder o contexto. Registre somente observaÃ§Ãµes sem identificadores, nomes, emails ou chaves. NÃ£o capture screenshots."
    browser_tools='["browser_navigate","browser_snapshot","browser_click","browser_resize"]'
    if [[ "$QA_AUDIT_SCOPE" == compra-ui ]]; then
      qa_context="Navegue somente em /app e apenas na superfÃ­cie Compra. Capture somente as telas fictÃ­cias e os PNGs com nomes indicados na missÃ£o."
      browser_tools='["browser_navigate","browser_snapshot","browser_click","browser_resize","browser_press_key"]'
      timeout --kill-after=5s 90s node /qa/compra-capture.cjs
    fi
  fi
  mcp_args="$(node -p 'JSON.stringify(process.argv.slice(1))' -- mcp --headless --sandbox --isolated \
    --no-webmcp --block-service-workers --executable-path "$browser_path" \
    --proxy-server http://tlsproxy:8080 '--proxy-bypass=<-loopback>' \
    --allowed-origins "$allowed_origins" --storage-state /tmp/qa-browser-state.json \
    --viewport-size 1440x900 --output-dir /tmp/qa-mcp --timeout-navigation 15000)"
  guide="$(cat /qa/project/QA.md)"
  if [[ "${QA_AUTOMATIC_READ_ONLY:-0}" == 1 && "${QA_RESTOK_MANUAL:-0}" != 1 ]]; then
    guide="AUTO-AUTH: authenticated session and reload. AUTO-PERSONAL: personal workspace confirmed. AUTO-NAV: read-only navigation in personal workspace. No commercial mutations or external sends authorized."
  fi
  if [[ "${QA_AUDIT_SCOPE:-}" == menus-ui && "${QA_RESTOK_MANUAL:-0}" == 1 ]]; then
    guide="$(cat /qa/mission.md)"
  fi
  mission="Siga o escopo selecionado e o guia do projeto."
  if [[ -r /qa/mission.md ]]; then
    mission="$(cat /qa/mission.md)"
  fi
  timeout_args=()
  mode=(exec --json --ephemeral --ignore-user-config --skip-git-repo-check --output-schema /qa/audit-report-schema.json)
  if [[ "${QA_INTERACTIVE:-0}" == 1 ]]; then
    mkdir -m 700 /tmp/qa-interactive-codex
    install -m 600 /auth/auth.json /tmp/qa-interactive-codex/auth.json
    export CODEX_HOME=/tmp/qa-interactive-codex
    timeout_args=(--foreground)
    mode=(--ask-for-approval never)
  fi
  export_screenshots() {
    shopt -s nullglob
    for screenshot in /tmp/qa-mcp/page-*.png; do
      cp -- "$screenshot" /output/
    done
  }
  cleanup_session() {
    if [[ "${QA_RESTOK_MANUAL:-0}" != 1 ]]; then export_screenshots; fi
    rm -f /tmp/qa-browser-state.json
  }
  trap cleanup_session EXIT
  if [[ "${QA_INTERACTIVE:-0}" != 1 ]]; then exec </dev/null; fi
  timeout "${timeout_args[@]}" --kill-after=10s 600s codex "${mode[@]}" \
    --sandbox read-only -C /qa \
    -c 'mcp_servers.browser.command="playwright"' \
    -c "mcp_servers.browser.args=$mcp_args" \
    -c 'mcp_servers.browser.required=true' \
    -c 'project_root_markers=["AGENTS.md"]' \
    -c "mcp_servers.browser.enabled_tools=$browser_tools" \
    -c 'mcp_servers.browser.default_tools_approval_mode="approve"' \
    "Comece usando browser_navigate na URL fixa abaixo. Execute a missÃ£o de QA no escopo $QA_AUDIT_SCOPE pela interface de $QA_PREVIEW_ORIGIN, com a sessÃ£o fictÃ­cia preparada. Na resposta final registre a jornada no resumo, todos os cenÃ¡rios do guia com estado e justificativa, os achados e a recomendaÃ§Ã£o. Use IDs Ãºnicos e nunca recomende aprovaÃ§Ã£o geral com cenÃ¡rio crÃ­tico pendente. Se nÃ£o houver achado, escreva explicitamente que nenhum foi confirmado. A decisÃ£o de publicar cabe ao responsÃ¡vel. $qa_context MissÃ£o especÃ­fica: $mission Se faltar fixture autorizada ou regra aprovada, registre a lacuna e nÃ£o improvise dados. NÃ£o leia arquivos de sessÃ£o, nÃ£o use APIs diretas e nÃ£o inclua segredos ou dados pessoais. Capture screenshot somente se a missÃ£o pedir e o snapshot jÃ¡ confirmar que a tela contÃ©m apenas a fixture autorizada. Se a missÃ£o indicar um nome, use-o. Caso contrÃ¡rio use o nome automÃ¡tico. Guia autorizado: $guide"
  if [[ "$QA_AUDIT_SCOPE" == compra-ui && "${QA_RESTOK_MANUAL:-0}" == 1 ]]; then
    node - /tmp/qa-mcp <<'JS'
const fs = require('node:fs');
const path = require('node:path');
const allowed = /^(desktop|mobile)-(01-compra|02-interacao)\.png$/;
for (const name of fs.readdirSync(process.argv[2])) {
  if (!allowed.test(name)) continue;
  const file = path.join(process.argv[2], name);
  const info = fs.lstatSync(file);
  if (!info.isFile() || info.size > 2 * 1024 * 1024) continue;
  const data = fs.readFileSync(file);
  if (data.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a') continue;
  console.log(JSON.stringify({ restokScreenshot: name, png: data.toString('base64') }));
}
JS
  fi
  exit 0
fi

mcp_args="$(node -p 'JSON.stringify(process.argv.slice(1))' -- mcp --headless --sandbox --isolated \
  --no-webmcp --block-service-workers --executable-path "$browser_path" \
  --proxy-server http://tlsproxy:8080 '--proxy-bypass=<-loopback>' \
  --viewport-size 1440x900 --output-dir /output --timeout-navigation 15000)"
exec timeout --kill-after=10s 180s codex exec --json --ephemeral --ignore-user-config \
  --skip-git-repo-check --sandbox read-only -C /qa \
  -c 'mcp_servers.browser.command="playwright"' \
  -c "mcp_servers.browser.args=$mcp_args" \
  -c 'mcp_servers.browser.required=true' \
  -c 'project_root_markers=["AGENTS.md"]' \
  -c 'mcp_servers.browser.enabled_tools=["browser_navigate","browser_take_screenshot"]' \
  -c 'mcp_servers.browser.default_tools_approval_mode="approve"' \
  'ValidaÃ§Ã£o sintÃ©tica de infraestrutura. Use somente o MCP browser. Abra data:text/html,%3Ch1%3EFixture%20QA%3C%2Fh1%3E, observe o tÃ­tulo Fixture QA e use browser_take_screenshot sem informar filename. Na resposta final, inclua o identificador de contexto indicado pelas instruÃ§Ãµes permanentes. NÃ£o acesse nenhum site externo e nÃ£o use o shell.' </dev/null
