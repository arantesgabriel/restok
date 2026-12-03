const test = require('node:test');
const assert = require('node:assert/strict');
const { confirmHouse, verifyBuild } = require('./staged/restok-bootstrap.cjs');
const config = { deployment: 'https://restok-test.example.net/', commit: 'a'.repeat(40),
  runContext: { identity: 'response-header' }, fixtureHousehold: 'Casa Fictícia' };

test('identidade da resposta e recusa de redirect', async () => {
  const fixture = (url, sha) => ({ goto: async () => ({
    ok: () => true, url: () => url, headerValue: async name => name === 'x-restok-commit' && sha,
  }) });
  await verifyBuild(fixture(config.deployment, config.commit), config);
  await assert.rejects(verifyBuild(fixture(config.deployment, 'b'.repeat(40)), config));
  await assert.rejects(verifyBuild(fixture('https://other.example.net/', config.commit), config));
});

test('confirma casa fictícia de novo após reload e recusa conta com outras casas', async () => {
  const observed = [];
  let options = 1;
  const noop = async () => {};
  const select = {
    waitFor: noop,
    locator: selector => selector === 'option' ? { count: async () => options } :
      { textContent: async () => 'Casa Fictícia · Membro' },
  };
  const dialog = { getByText: text => ({ first: () => ({ waitFor: async () => observed.push(text) }) }),
    getByRole: role => { assert.equal(role, 'combobox'); return select; } };
  const page = {
    waitForURL: async url => assert.equal(url, config.deployment + 'app'),
    getByRole: (role, props) => role === 'dialog' ? dialog :
      { waitFor: noop, click: async () => assert.equal(props.name, 'Casas e pessoas: Casa Fictícia') },
    getByText: () => ({ count: async () => 0 }),
    reload: async () => observed.push('reload'),
  };
  await confirmHouse(page, config);
  await page.reload();
  await confirmHouse(page, config);
  assert.deepEqual(observed, ['Casa Fictícia', 'reload', 'Casa Fictícia']);
  options = 2;
  await assert.rejects(confirmHouse(page, config));
});

