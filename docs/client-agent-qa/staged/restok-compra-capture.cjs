const { chromium } = require('playwright');
const assert = require('node:assert/strict');

async function main() {
  const config = require('/qa/project/config.json');
  const frontend = new URL(config.deployment);
  const url = new URL('/app', frontend).href;
  const browser = await chromium.launch({
    headless: true, chromiumSandbox: true,
    proxy: { server: 'http://tlsproxy:8080', bypass: '<-loopback>' },
  });
  try {
    for (const [name, size] of Object.entries(config.viewports)) {
      const context = await browser.newContext({
        storageState: '/tmp/qa-browser-state.json',
        viewport: { width: size[0], height: size[1] },
        serviceWorkers: 'block', acceptDownloads: false,
      });
      try {
        await context.route('**/*', route => {
          const request = route.request();
          const origin = new URL(request.url()).origin;
          return origin === frontend.origin ||
            (origin === config.backendOrigin && !request.isNavigationRequest())
            ? route.continue() : route.abort();
        });
        const page = await context.newPage();
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 });
        assert.equal(page.url(), url);
        // These captures describe only the empty Compra fixture already checked by bootstrap.
        await page.getByRole('button', { name: 'Nova compra', exact: true }).first().waitFor({ timeout: 15000 });
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({ path: '/tmp/qa-mcp/' + name + '-01-compra.png', animations: 'disabled', timeout: 10000 });
        await page.keyboard.press('Tab');
        const focus = page.getByRole('link', { name: 'Ir para o conteúdo', exact: true }).and(page.locator(':focus'));
        if (await focus.count()) {
          await page.screenshot({ path: '/tmp/qa-mcp/' + name + '-02-interacao.png', animations: 'disabled', timeout: 10000 });
        }
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
  }
}
main().catch(() => {
  console.error('Não foi possível capturar a fixture de Compra no navegador isolado.');
  process.exitCode = 1;
});
