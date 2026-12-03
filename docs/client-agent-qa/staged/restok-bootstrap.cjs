const fs = require('node:fs');
const assert = require('node:assert/strict');

const proxy = { server: 'http://tlsproxy:8080', bypass: '<-loopback>' };
const timeout = 15000;

async function verifyBuild(page, config) {
  const target = new URL(config.deployment);
  const response = await page.goto(target.href, { waitUntil: 'domcontentloaded', timeout });
  assert(response?.ok() && response.url() === target.href);
  if (config.runContext.identity === 'response-header') {
    assert.equal(await response.headerValue('x-restok-commit'), config.commit);
  }
}

async function confirmHouse(page, config) {
  await page.waitForURL(new URL('/app', config.deployment).href, { timeout });
  await page.getByRole('button', { name: /^Perfil de/ }).waitFor({ timeout });
  assert.equal(await page.getByText('Não foi possível atualizar a lista', { exact: true }).count(), 0);
  await page.getByRole('button', { name: 'Casas e pessoas: ' + config.fixtureHousehold, exact: true }).click({ timeout });
  const dialog = page.getByRole('dialog');
  await dialog.getByText(config.fixtureHousehold, { exact: true }).first().waitFor({ timeout });
  const select = dialog.getByRole('combobox', { name: 'Selecionar casa' });
  await select.waitFor({ timeout });
  assert.equal(await select.locator('option').count(), 1);
  assert((await select.locator('option:checked').textContent()).trim().startsWith(config.fixtureHousehold + ' · '));
}

async function restrictRequests(context, target, backend) {
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    return url.origin === target.origin ||
      (url.origin === backend && !route.request().isNavigationRequest())
      ? route.continue() : route.abort();
  });
}

async function main(mode) {
  const { chromium, request } = require('playwright');
  assert(['before', 'after', 'login'].includes(mode));
  const config = JSON.parse(fs.readFileSync('/qa/restok-run.json', 'utf8'));
  const target = new URL(config.deployment);
  const accessFile = '/state/access.json';
  const sessionFile = '/state/state.json';
  const isAppCookie = cookie => /^sb-gweynnnjcqafkhpynmrx-auth-token(?:\.\d+)?$/.test(cookie.name);
  if (mode === 'before' && config.access === 'vercel-share') {
    const link = new URL(fs.readFileSync(0, 'utf8').trim());
    assert(link.origin === target.origin && link.pathname === '/' && !link.hash && !link.username && !link.password);
    assert.deepEqual([...link.searchParams.keys()], ['_vercel_share']);
    assert(/^[A-Za-z0-9_-]{10,256}$/.test(link.searchParams.get('_vercel_share')));
    const transport = await request.newContext({ proxy, timeout });
    try {
      const response = await transport.get(link.href, { maxRedirects: 0 });
      assert(response.ok() || ([302, 303, 307, 308].includes(response.status()) &&
        new URL(response.headers().location, target).href === target.href));
      const state = await transport.storageState();
      assert(state.cookies.length && state.cookies.every(cookie => cookie.secure && cookie.domain === target.hostname));
      fs.writeFileSync(accessFile, JSON.stringify({ cookies: state.cookies, origins: [] }), { flag: 'wx', mode: 0o600 });
    } finally {
      await transport.dispose();
    }
  }
  const browser = await chromium.launch({ headless: true, chromiumSandbox: true, proxy });
  try {
    let accessState;
    if (config.access === 'vercel-share') {
      accessState = JSON.parse(fs.readFileSync(mode === 'after' ? sessionFile : accessFile, 'utf8'));
      accessState.cookies = accessState.cookies.filter(cookie => !isAppCookie(cookie));
    }
    const context = await browser.newContext({
      storageState: accessState, serviceWorkers: 'block', acceptDownloads: false,
      viewport: { width: 1440, height: 900 },
    });
    await restrictRequests(context, target, mode === 'login' ? config.backendOrigin : null);
    const page = await context.newPage();
    if (mode !== 'login') {
      await verifyBuild(page, config);
      console.log(JSON.stringify({ restokIdentity: mode, commit: config.commit }));
      return;
    }

    const input = JSON.parse(fs.readFileSync(0, 'utf8'));
    assert(typeof input.email === 'string' && input.email && typeof input.password === 'string' && input.password);
    const login = new URL('/login', target).href;
    const response = await page.goto(login, { waitUntil: 'domcontentloaded', timeout });
    assert(response?.ok() && page.url() === login);
    if (config.runContext.identity === 'response-header') {
      assert.equal(await response.headerValue('x-restok-commit'), config.commit);
    }
    await page.locator('#email').fill(input.email);
    await page.locator('#password').fill(input.password);
    input.email = input.password = null;
    await page.getByRole('button', { name: 'Entrar', exact: true }).click({ timeout });
    await confirmHouse(page, config);
    await page.reload({ waitUntil: 'domcontentloaded', timeout });
    await confirmHouse(page, config);

    const state = await context.storageState();
    const appCookies = state.cookies
      .filter(cookie => cookie.domain === target.hostname && cookie.path === '/' && isAppCookie(cookie))
      .map(cookie => ({ ...cookie, secure: true }));
    assert(appCookies.length);
    const cookies = [...(accessState?.cookies ?? []), ...appCookies];
    const handoff = await browser.newContext({
      storageState: { cookies, origins: [] }, serviceWorkers: 'block', acceptDownloads: false,
      viewport: { width: 1440, height: 900 },
    });
    try {
      await restrictRequests(handoff, target, config.backendOrigin);
      const isolated = await handoff.newPage();
      await isolated.goto(new URL('/app', target).href, { waitUntil: 'domcontentloaded', timeout });
      await confirmHouse(isolated, config);
    } finally {
      await handoff.close();
    }
    fs.writeFileSync(sessionFile, JSON.stringify({ cookies, origins: [] }), { flag: 'wx', mode: 0o600 });
    if (accessState) fs.unlinkSync(accessFile);
    console.log(JSON.stringify({ bootstrap: true, project: 'restok', login: true, reload: true, household: true }));
  } finally {
    await browser.close();
  }
}
if (require.main === module) main(process.argv[2]).catch(() => {
  console.error('Restok: identidade, autenticação ou casa fictícia não comprovada.');
  process.exitCode = 1;
});
module.exports = { verifyBuild, confirmHouse };

