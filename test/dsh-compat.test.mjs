// DSH 0.3 compatibility regressions.
//
// The host moved agent creation to `ctx.agents`, moved route admission into
// `webServer.register({ auth })`, and ships React 19. These tests pin the
// plugin-side half of that migration without starting a real DSH process.
//
//   node test/dsh-compat.test.mjs

import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { apply } from '../index.js';
import { createSeededSession } from '../src/sync.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

// ── the manifest accepts the runtime this code was migrated to ─────────────
{
  assert.equal(manifest.engines?.dsh, '^0.3.0-rc.5', 'engines.dsh targets DSH 0.3.0-rc.5 and later 0.3.x');
  assert.equal(manifest.peerDependencies?.react, '^19.3.1', 'the client bundle compiles against React 19');
}

// ── seeded sessions go through ctx.agents.create ───────────────────────────
{
  const calls = [];
  const live = { id: 'seed-1' };
  const seed = [{ type: 'turn/start', seq: 0, time: 1, data: { turn: 1 } }];
  let received;
  let flushed;
  const ctx = {
    get(service) {
      if (service === 'agents') {
        return {
          async create(options) {
            calls.push('create');
            received = options;
            return {
              agent: { id: options.sessionId },
              async dispose() {
                calls.push('dispose');
              },
            };
          },
        };
      }
      if (service === 'sessions') {
        return {
          get(id) {
            calls.push('get');
            return id === live.id ? live : undefined;
          },
          async flush(session) {
            calls.push('flush');
            flushed = session;
          },
        };
      }
      return undefined;
    },
  };

  const result = await createSeededSession({
    ctx,
    sessionId: 'seed-1',
    cwd: 'C:/conversations',
    seed,
    provider: 'deepseek-web',
    model: 'deepseek-web-chat',
    warn: () => {},
  });

  assert.equal(result.ok, true);
  assert.deepEqual(received, {
    sessionId: 'seed-1',
    meta: { cwd: 'C:/conversations' },
    seed,
    agentOptions: { provider: 'deepseek-web', model: 'deepseek-web-chat' },
  });
  assert.equal(flushed, live, 'the live session is flushed before the handle is disposed');
  assert.deepEqual(calls, ['create', 'get', 'flush', 'dispose'], 'flush happens before teardown');
}

// ── the legacy AgentLoop factory is no longer required ──────────────────────
{
  let warning = '';
  const result = await createSeededSession({
    ctx: { get: () => undefined },
    sessionId: 'seed-2',
    cwd: 'C:/conversations',
    seed: [],
    provider: 'deepseek-web',
    model: 'deepseek-web-chat',
    warn: (message) => { warning = message; },
  });
  assert.equal(result.ok, false);
  assert.match(result.error, /agents registry/);
  assert.match(warning, /agents registry/);
}

// ── the settings route relies on WebServer's required-auth admission ───────
{
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsw-dsh-compat-'));
  const previousHome = process.env.DSH_HOME;
  const previousToken = process.env.DEEPSEEK_WEB_TOKEN;
  process.env.DSH_HOME = temp;
  delete process.env.DEEPSEEK_WEB_TOKEN;

  let route;
  const disposers = [];
  const llm = {
    registerAdapter() { return () => {}; },
    registerConfigurableProviders() { return () => {}; },
  };
  const ctx = {
    logger: { warn() {}, info() {} },
    fiber: { entry: { options: { id: 'deepseek-web' } } },
    llm,
    effect(fn) {
      const dispose = fn();
      if (typeof dispose === 'function') disposers.push(dispose);
      return dispose;
    },
    on() { return () => {}; },
    get(service) {
      if (service === 'webServer') {
        return {
          register(definition) {
            route = definition;
            return () => {};
          },
        };
      }
      if (service === 'tools') return { guard() { return () => {}; } };
      if (service === 'agents') return { async create() { throw new Error('not used during mount'); } };
      return undefined;
    },
  };

  try {
    await apply(ctx, { syncIntervalSeconds: 0 });
    assert.ok(route, 'the settings route registered');
    assert.equal(route.kind, 'prefix');
    assert.equal(route.path, '/dsh-deepseek-web/api');
    assert.equal(route.auth, 'required', 'the route is not accidentally anonymous');

    let status = 0;
    let body = '';
    const res = {
      statusCode: 0,
      setHeader() {},
      end(chunk) {
        body = chunk ?? body;
      },
    };
    await route.handler(
      { method: 'GET', url: '/dsh-deepseek-web/api/status', headers: {} },
      res,
    );
    status = res.statusCode;
    assert.equal(status, 200, 'the handler no longer depends on the removed connection.requestRejection');
    const payload = JSON.parse(body);
    assert.equal(payload.plugin, 'deepseek-web');
    assert.equal(payload.version, manifest.version);
    assert.equal(payload.capabilities.agents, true);
    assert.equal(payload.hasToken, false);
  } finally {
    for (const dispose of disposers.reverse()) {
      try { dispose(); } catch { /* best-effort test teardown */ }
    }
    if (previousHome === undefined) delete process.env.DSH_HOME;
    else process.env.DSH_HOME = previousHome;
    if (previousToken === undefined) delete process.env.DEEPSEEK_WEB_TOKEN;
    else process.env.DEEPSEEK_WEB_TOKEN = previousToken;
    fs.rmSync(temp, { recursive: true, force: true });
  }
}

// ── removed host APIs do not creep back into the shipped source ─────────────
{
  const indexSource = fs.readFileSync(path.join(root, 'index.js'), 'utf8');
  const syncSource = fs.readFileSync(path.join(root, 'src', 'sync.js'), 'utf8');
  assert.equal(indexSource.includes('requestRejection'), false, 'the removed connection request fence is gone');
  assert.equal(/\.createAgent\s*\(/.test(syncSource), false, 'seeded sessions use ctx.agents.create, not AgentLoop.createAgent');
}

console.log('dsh-compat.test.mjs: all assertions passed');
