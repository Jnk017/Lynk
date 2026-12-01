const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { test } = require('node:test');

const app = process.cwd();
const appRequire = createRequire(path.join(app, 'package.json'));
const ts = appRequire('typescript');
function load(file, dependencies = {}) {
  const source = fs.readFileSync(path.join(app, file), 'utf8');
  const output = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  const module = { exports: {} };
  const requireSource = (name) => Object.hasOwn(dependencies, name) ? dependencies[name] : appRequire(name);
  new Function('require', 'module', 'exports', output)(requireSource, module, module.exports);
  return module.exports;
}

const contract = load('src/services/release-contract.ts');
function capabilities(stage) {
  const enabled = stage === 'production';
  return {
    releaseStage: stage,
    features: Object.fromEntries(contract.releaseFeatures.map(key => [key, enabled])),
    moderationMode: enabled ? 'automated' : 'manual',
  };
}

test('all commercial features are unavailable in Alpha and unknown states', () => {
  for (const key of contract.releaseFeatures) {
    assert.equal(contract.featureAvailable(contract.parseCapabilities(capabilities('alpha')), key), false);
    assert.equal(contract.featureAvailable(undefined, key), false);
    assert.equal(contract.featureAvailable(contract.parseCapabilities(capabilities('production')), key), true);
  }
});

test('rejects malformed and contradictory server contracts', () => {
  const bad = capabilities('alpha');
  bad.features.openai = true;
  assert.throws(() => contract.parseCapabilities(bad));
  delete bad.features.openai;
  assert.throws(() => contract.parseCapabilities(bad));
  assert.throws(() => contract.parseCapabilities(null));
  assert.throws(() => contract.parseCapabilities({ releaseStage: 'unknown' }));
});

test('maps sensitive routes and leaves ordinary read and messaging routes available', () => {
  const blocked = [
    ['/auth/pi', 'POST'], ['/auth/pi/login', 'POST'],
    ['/payment/providers/pawapay/create', 'POST'], ['/payment/providers/binance_pay/create', 'POST'],
    ['/payments/pi/approve', 'POST'], ['/payments/pi/incomplete', 'POST'], ['/payment/pi/verify', 'POST'],
    ['/subscription/subscribe', 'POST'], ['/gifts/send', 'POST'], ['/staking', 'POST'],
    ['/staking/id/confirm', 'POST'], ['/marriage-stake/id/proof', 'POST'],
    ['/matchmaking/ai-session/id/drop/id', 'PATCH'], ['/profile/bio/suggestion', 'GET'],
  ];
  for (const [route, method] of blocked) assert.ok(contract.requiredFeatures(route, method).length, route);
  for (const [route, method] of [['/auth/login','POST'], ['/auth/register','POST'], ['/matchmaking/swipe/id','POST'], ['/chat/rooms/id/messages','POST'], ['/subscription/plans','GET'], ['/gifts/catalog','GET'], ['/payment/transactions','GET']]) {
    assert.deepEqual(contract.requiredFeatures(route, method), [], route);
  }
});

test('fresh HTTP capabilities fail closed; alpha build rejects a production API', async () => {
  let stage = 'alpha';
  let calls = 0;
  let channel;
  const original = process.env.EXPO_PUBLIC_LYNK_RELEASE_STAGE;
  delete process.env.EXPO_PUBLIC_LYNK_RELEASE_STAGE;
  const server = http.createServer((req, res) => {
    calls++;
    channel = req.headers['x-lynk-channel'];
    assert.equal(req.url, '/api/v1/capabilities');
    assert.equal(req.headers.authorization, undefined);
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(capabilities(stage)));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const client = load('src/services/release-capabilities.ts', {
    '../constants/api': { API_BASE_URL: 'http://127.0.0.1:' + server.address().port + '/api/v1' },
    './release-contract': contract,
  });
  try {
    await assert.rejects(client.requireFeatures('realPayments'));
    assert.equal(channel, client.RELEASE_CHANNEL);
    stage = 'production';
    await client.requireFeatures('realPayments');
    assert.equal(calls, 2);
    process.env.EXPO_PUBLIC_LYNK_RELEASE_STAGE = 'alpha';
    await assert.rejects(client.requireFeatures('realPayments'));
    await assert.rejects(client.fetchReleaseCapabilities());
    delete process.env.EXPO_PUBLIC_LYNK_RELEASE_STAGE;
    stage = 'alpha';
    await assert.rejects(client.guardApiRequest('/subscription/subscribe', 'POST'));
    const previous = calls;
    await client.guardApiRequest('/auth/login', 'POST');
    assert.equal(calls, previous);
    if (client.RELEASE_CHANNEL === 'pi') {
      let sdkCalls = 0;
      const previousWindow = global.window;
      global.window = { Pi: {
        init() { sdkCalls++; },
        authenticate() { sdkCalls++; },
        createPayment() { sdkCalls++; },
      }};
      try {
        const sdk = load('src/services/pi/pi-sdk.service.ts', {
          '../release-capabilities': client,
          '../api/client': { lynkApi() { throw Error('Unexpected provider request'); } },
        });
        await assert.rejects(sdk.authenticateWithPi());
        await assert.rejects(sdk.createPiPayment({}, {}));
        assert.equal(sdkCalls, 0);
      } finally { global.window = previousWindow; }
    }
    stage = 'production';
    if (client.RELEASE_CHANNEL === 'global') {
      await assert.rejects(client.guardApiRequest('/auth/pi', 'POST'));
    } else {
      await assert.rejects(client.guardApiRequest('/payment/providers/pawapay/create', 'POST'));
    }
    await new Promise(resolve => server.close(resolve));
    await assert.rejects(client.requireFeatures('realPayments'));
  } finally {
    if (server.listening) await new Promise(resolve => server.close(resolve));
    if (original === undefined) delete process.env.EXPO_PUBLIC_LYNK_RELEASE_STAGE;
    else process.env.EXPO_PUBLIC_LYNK_RELEASE_STAGE = original;
  }
});
