import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VaillantClient, getRealm, generatePkce, VaillantError } from '../src/vaillant/client.js';

const account = {
  username: 'me@example.com',
  password: 'secret',
  brand: 'vaillant',
  country: 'france',
};

// A scripted fetch: answers in order, records the requests.
function scriptedFetch(answers) {
  const calls = [];
  const fn = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    const next = answers.shift();
    if (!next) {
      throw new Error(`unexpected request ${url}`);
    }
    return next;
  };
  fn.calls = calls;
  return fn;
}

const reply = ({ status = 200, json, text = '', headers = {}, cookies = [] } = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: {
    get: (name) => headers[name.toLowerCase()] ?? null,
    getSetCookie: () => cookies,
  },
  json: async () => json,
  text: async () => text,
});

const loginAnswers = () => [
  reply({
    text: '<form action="https://identity.vaillant-group.com/auth/realms/vaillant-france-b2c/login-actions/authenticate?a=1&amp;b=2">',
    cookies: ['KC=1; Path=/'],
  }),
  reply({ status: 302, headers: { location: 'enduservaillant.page.link://login?code=CODE' } }),
  reply({ json: { access_token: 'A1', refresh_token: 'R1', expires_in: 300 } }),
];

test('getRealm follows the brand and country', () => {
  assert.equal(getRealm('vaillant', 'france'), 'vaillant-france-b2c');
  assert.equal(getRealm('bulex', 'belgium'), 'bulex-b2c');
  assert.equal(getRealm('vaillant'), 'vaillant-b2c');
});

test('generatePkce gives a verifier and its S256 challenge', () => {
  const { verifier, challenge } = generatePkce();
  assert.ok(verifier.length >= 43);
  assert.match(challenge, /^[A-Za-z0-9_-]+$/);
});

test('login scrapes the form, posts the credentials and exchanges the code', async () => {
  const fetch = scriptedFetch(loginAnswers());
  const client = new VaillantClient(account, { fetch });
  await client.login();
  assert.equal(client.token.access, 'A1');
  const [, post, token] = fetch.calls;
  assert.equal(post.options.method, 'POST');
  assert.ok(post.url.includes('a=1&b=2'), 'HTML entities of the action are decoded');
  assert.equal(post.options.headers.Cookie, 'KC=1');
  assert.match(post.options.body, /username=me%40example\.com/);
  assert.match(token.options.body, /grant_type=authorization_code/);
  assert.match(token.options.body, /code=CODE/);
});

test('a refused login says so, without leaking the password', async () => {
  const fetch = scriptedFetch([loginAnswers()[0], reply({ status: 200 })]);
  const client = new VaillantClient(account, { fetch });
  await assert.rejects(client.login(), (err) => {
    assert.ok(err instanceof VaillantError);
    assert.ok(!err.message.includes('secret'));
    return /refused/.test(err.message);
  });
});

test('login needs credentials', async () => {
  const client = new VaillantClient({ ...account, password: '' }, { fetch: scriptedFetch([]) });
  await assert.rejects(client.login(), /Missing/);
});

test('requests carry the bearer token and the app headers; the token is reused', async () => {
  const fetch = scriptedFetch([
    ...loginAnswers(),
    reply({ json: [{ systemId: 's1', homeName: 'Home' }] }),
    reply({ json: [] }),
  ]);
  const client = new VaillantClient(account, { fetch });
  assert.deepEqual(await client.getHomes(), [{ systemId: 's1', homeName: 'Home' }]);
  await client.getHomes();
  const api = fetch.calls.filter((c) => c.url.includes('/homes'));
  assert.equal(api.length, 2);
  assert.equal(api[0].options.headers.Authorization, 'Bearer A1');
  assert.ok(api[0].options.headers['ocp-apim-subscription-key']);
  assert.equal(fetch.calls.filter((c) => c.url.includes('/token')).length, 1);
});

test('an expired token is refreshed', async () => {
  let now = 0;
  const fetch = scriptedFetch([
    ...loginAnswers(),
    reply({ json: [] }),
    reply({ json: { access_token: 'A2', refresh_token: 'R2', expires_in: 300 } }),
    reply({ json: [] }),
  ]);
  const client = new VaillantClient(account, { fetch, now: () => now });
  await client.getHomes();
  now = 400_000;
  await client.getHomes();
  assert.match(fetch.calls.at(-2).options.body, /grant_type=refresh_token/);
  assert.equal(client.token.access, 'A2');
});

test('a 401 triggers one new login, then a second failure throws', async () => {
  const fetch = scriptedFetch([
    ...loginAnswers(),
    reply({ status: 401 }),
    ...loginAnswers(),
    reply({ status: 500 }),
  ]);
  const client = new VaillantClient(account, { fetch });
  await assert.rejects(client.getHomes(), (err) => err.status === 500);
});

test('commands use the documented paths and bodies', async () => {
  const fetch = scriptedFetch([
    ...loginAnswers(),
    reply({ status: 204 }),
    reply({ status: 204 }),
    reply({ status: 204 }),
  ]);
  const client = new VaillantClient(account, { fetch });
  await client.setZoneSetpoint('s1', 0, 21);
  await client.setZoneQuickVeto('s1', 0, 22);
  await client.setHotWaterSetpoint('s1', 0, 50.4);
  const [, , , a, b, c] = fetch.calls;
  assert.ok(a.url.endsWith('/systems/s1/tli/zones/0/manual-mode-setpoint'));
  assert.deepEqual(JSON.parse(a.options.body), { setpoint: 21, type: 'HEATING' });
  assert.ok(b.url.endsWith('/zones/0/quick-veto'));
  assert.equal(JSON.parse(b.options.body).desiredRoomTemperatureSetpoint, 22);
  assert.equal(JSON.parse(c.options.body).setpoint, 50);
});

test('every request carries a deadline', async () => {
  const fetch = scriptedFetch([...loginAnswers(), reply({ json: [] })]);
  const client = new VaillantClient(account, { fetch });
  await client.request('GET', '/homes');
  assert.equal(fetch.calls.length, 4);
  for (const call of fetch.calls) {
    assert.ok(call.options.signal instanceof AbortSignal);
  }
});

test('a body cut by the deadline is an error, not an empty answer', async () => {
  const timeout = Object.assign(new Error('The operation was aborted due to timeout'), {
    name: 'TimeoutError',
  });
  const cut = {
    ...reply(),
    json: async () => {
      throw timeout;
    },
  };
  const client = new VaillantClient(account, {
    fetch: scriptedFetch([...loginAnswers(), cut]),
  });
  await assert.rejects(client.request('GET', '/homes'), { name: 'TimeoutError' });
});
