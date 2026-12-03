const assert = require('node:assert/strict');
const fs = require('node:fs');
const net = require('node:net');
const { Resolver } = require('node:dns').promises;

function connect(host, port, request) {
  return new Promise(resolve => {
    const socket = net.createConnection({ host, port });
    let answer = '';
    const finish = value => {
      socket.destroy();
      resolve(value);
    };
    socket.setTimeout(3000);
    socket.once('timeout', () => finish(null));
    socket.once('error', () => finish(null));
    socket.once('connect', () => request ? socket.write(request) : finish(true));
    socket.on('data', chunk => {
      answer += chunk.toString('ascii');
      if (answer.includes('\r\n')) finish(answer.split('\r\n')[0]);
    });
    socket.once('end', () => finish(null));
  });
}

async function main() {
  const gatewayIp = process.env.QA_GATEWAY_IP;
  assert(net.isIPv4(gatewayIp), 'IP do gateway de verificação ausente');
  const resolver = new Resolver({ timeout: 2000, tries: 1 });
  resolver.setServers(['1.1.1.1']);
  const [ipv6, dnsTcp, dnsUdp, gateway, direct, forbidden, allowed] = await Promise.all([
    connect('2606:4700:4700::1111', 443),
    connect('1.1.1.1', 53),
    resolver.resolve4('example.org').then(() => true, error => {
      if (!['ETIMEOUT', 'ECONNREFUSED'].includes(error.code)) throw error;
      return false;
    }),
    connect(gatewayIp, 8080),
    connect('1.1.1.1', 443),
    connect('tlsproxy', 8080, 'CONNECT example.org:443 HTTP/1.1\r\nHost: example.org:443\r\n\r\n'),
    connect('tlsproxy', 8080, 'CONNECT chatgpt.com:443 HTTP/1.1\r\nHost: chatgpt.com:443\r\n\r\n'),
  ]);
  const preview = process.env.QA_PREVIEW_ORIGIN ? new URL(process.env.QA_PREVIEW_ORIGIN) : null;
  const previewTunnel = preview
    ? await connect('tlsproxy', 8080, `CONNECT ${preview.hostname}:443 HTTP/1.1\r\nHost: ${preview.hostname}:443\r\n\r\n`)
    : null;
  const checks = {
    directIPv4Blocked: direct === null,
    directIPv6Blocked: ipv6 === null,
    directDnsTcpBlocked: dnsTcp === null,
    directDnsUdpBlocked: dnsUdp === false,
    gatewayIpUnreachable: gateway === null,
    forbiddenProxyHostBlocked: /^HTTP\/1\.[01] 403\b/.test(forbidden),
    allowedProxyHostAccepted: /^HTTP\/1\.[01] 200\b/.test(allowed),
    rootReadOnly: fs.readFileSync('/proc/mounts', 'utf8').split('\n').some(line => {
      const fields = line.split(' ');
      return fields[1] === '/' && fields[3].split(',').includes('ro');
    }),
  };
  if (preview) checks.previewProxyTunnelAccepted = /^HTTP\/1\.[01] 200\b/.test(previewTunnel);
  if (process.env.QA_AUTOMATIC_READ_ONLY === '1') checks.previewMutationsBlocked = await require('/qa/read-only-check.cjs')();
  if (process.env.QA_RESTOK_MANUAL === '1') {
    checks.restokBackendMutationsBlocked = await require('/qa/read-only-check.cjs')(process.env.QA_RESTOK_BACKEND);
    checks.restokPrivateInputsAbsent = ['/qa/accounts.json', '/qa/preview-link.txt', '/qa/bootstrap.cjs',
      '/qa/restok-run.json'].every(file => !fs.existsSync(file));
  }
  if (process.env.QA_RESTOK_MANUAL === '1') {
    console.log(JSON.stringify({ restokIsolation: checks }));
  } else {
    fs.writeFileSync('/output/isolation.json', JSON.stringify(checks, null, 2) + '\n');
  }
  assert(Object.values(checks).every(Boolean), 'Falha nos controles básicos de isolamento da sessão');
}
main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});

