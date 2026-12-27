// DSH 0.4 compatibility regressions.
//
// 0.4 splits imported Session data from Agent startup, moves workspace
// directories into a default environment, and keeps route admission in
// `webServer.register({ auth })`. These tests pin the plugin-side half of that
// migration without starting a real DSH process.
//
//   node test/dsh-compat.test.mjs

import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { apply } from '../index.js';
import { createSeededSession, ensureWorkspace } from '../src/sync.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

// ── the manifest accepts the runtime this code was migrated to ─────────────
{
  assert.equal(manifest.engines?.dsh, '^0.4.0-rc.1', 'engines.dsh targets DSH 0.4.0-rc.1 and later 0.4.x');
  assert.equal(manifest.peerDependencies?.react, '^19.3.1', 'the client bundle compiles against React 19');
}

// ── imported history is created as data, then handed to createFromData ─────
{
  const calls = [];
  const live = { id: 'seed-1' };
  const seed = [{ type: 'turn/start', seq: 0, time: 1, data: { turn: 1 } }];
  const data = { header: { id: 'seed-1' } };
  let createArgs;
  let startArgs;
  let receivedData;
  let flushed;
  const ctx = {
    get(service) {
      if (service === 'sessionData') {
        return {
          async create(sessionId, meta, options) {
            calls.push('sessionData.create');
            createArgs = { sessionId, meta, options };
            return data;
          },
        };
      }
      if (service === 'agents') {
        return {
          async create() {
            calls.push('agents.create');
            throw new Error('empty Session creation must not be used for imported history');
          },
          async createFromData(actualData, options) {
            calls.push('createFromData');
            receivedData = actualData;
            startArgs = options;
            return {
              agent: { id: 'seed-1' },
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
  assert.deepEqual(createArgs, {
    sessionId: 'seed-1',
    meta: { cwd: 'C:/conversations' },
    options: { seed },
  });
  assert.equal(receivedData, data, 'writable Session data is handed over unchanged');
  assert.deepEqual(startArgs, {
    agentOptions: { provider: 'deepseek-web', model: 'deepseek-web-chat' },
  });
  assert.equal(flushed, live, 'the live session is flushed before the handle is disposed');
  assert.deepEqual(
    calls,
    ['sessionData.create', 'createFromData', 'get', 'flush', 'dispose'],
    'data creation precedes startup, and flush happens before teardown',
  );
}

// ── a failed createFromData keeps registry-owned cleanup ────────────────────
{
  let closed = false;
  const data = {
    async close() { closed = true; },
  };
  let warning = '';
  const ctx = {
    get(service) {
      if (service === 'sessionData') {
        return { async create() { return data; } };
      }
      if (service === 'agents') {
        return {
          async createFromData() { throw new Error('startup failed'); },
        };
      }
      return undefined;
    },
  };
  const result = await createSeededSession({
    ctx,
    sessionId: 'seed-failed',
    cwd: 'C:/conversations',
    seed: [],
    provider: 'deepseek-web',
    model: 'deepseek-web-chat',
    warn: (message) => { warning = message; },
  });
  assert.equal(result.ok, false);
  assert.match(result.error, /startup failed/);
  assert.match(warning, /could not create session/);
  assert.equal(closed, false, 'ownership moved to the registry before startup failed');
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

// ── a missing sessionData service fails before touching the registry ────────
{
  let called = false;
  const result = await createSeededSession({
    ctx: {
      get(service) {
        if (service === 'agents') {
          return { async createFromData() { called = true; } };
        }
        return undefined;
      },
    },
    sessionId: 'seed-3',
    cwd: 'C:/conversations',
    seed: [],
    provider: 'deepseek-web',
    model: 'deepseek-web-chat',
    warn: () => {},
  });
  assert.equal(result.ok, false);
  assert.match(result.error, /sessionData service/);
  assert.equal(called, false, 'no Agent starts without writable Session data');
}

// ── workspace directories come from the default environment ─────────────────
{
  const mainDirectoryCalls = [];
  let createCalls = 0;
  const workspace = {
    id: 'ws-1',
    defaultEnvironmentId: 'env-1',
    async attachSession() {},
  };
  const registry = {
    async resolveByPath(directory) {
      assert.equal(directory, 'C:/conversations');
      return workspace;
    },
    async create() {
      createCalls += 1;
      return workspace;
    },
    environments: {
      mainDirectory(id) {
        mainDirectoryCalls.push(id);
        return 'C:/canonical/conversations';
      },
    },
  };
  const provisioned = await ensureWorkspace(
    { workspaceRegistry: registry },
    'C:/conversations',
    () => {},
  );
  assert.equal(provisioned.error, null);
  assert.equal(provisioned.workspaceId, 'ws-1');
  assert.equal(provisioned.workspace, workspace);
  assert.equal(provisioned.directory, 'C:/canonical/conversations');
  assert.deepEqual(mainDirectoryCalls, ['env-1'], 'the default environment is resolved, not Workspace.path');
  assert.equal(createCalls, 0, 'an existing workspace is reused');
}

// A freshly created workspace resolves its environment's directory too.
{
  const workspace = {
    id: 'ws-2',
    defaultEnvironmentId: 'env-2',
    async attachSession() {},
  };
  const registry = {
    async resolveByPath() { return undefined; },
    async create(directory, title) {
      assert.equal(directory, 'C:/conversations');
      assert.equal(title, '对话');
      return workspace;
    },
    environments: {
      mainDirectory(id) {
        assert.equal(id, 'env-2');
        return 'C:/real/conversations';
      },
    },
  };
  const provisioned = await ensureWorkspace(
    { workspaceRegistry: registry },
    'C:/conversations',
    () => {},
  );
  assert.equal(provisioned.workspaceId, 'ws-2');
  assert.equal(provisioned.directory, 'C:/real/conversations');
  assert.equal(provisioned.error, null);
}

// A workspace whose folders were edited is still found by its recorded id.
{
  const workspace = {
    id: 'ws-tracked',
    defaultEnvironmentId: 'env-tracked',
    async attachSession() {},
  };
  const registry = {
    get(id) {
      assert.equal(id, 'ws-tracked');
      return workspace;
    },
    async resolveByPath() {
      throw new Error('path lookup must not run when the recorded workspace still exists');
    },
    async create() {
      throw new Error('must not create a second workspace');
    },
    environments: {
      mainDirectory(id) {
        assert.equal(id, 'env-tracked');
        return 'C:/moved/conversations';
      },
    },
  };
  const provisioned = await ensureWorkspace(
    { workspaceRegistry: registry, workspaceId: 'ws-tracked' },
    'C:/conversations',
    () => {},
  );
  assert.equal(provisioned.error, null);
  assert.equal(provisioned.workspaceId, 'ws-tracked');
  assert.equal(provisioned.directory, 'C:/moved/conversations');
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
      if (service === 'agents') return { async createFromData() { throw new Error('not used during mount'); } };
      if (service === 'sessionData') return { async create() { throw new Error('not used during mount'); } };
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
  assert.equal(indexSource.includes('.workspace?.path'), false, 'the removed Workspace.path is not read');
  assert.equal(/\.createAgent\s*\(/.test(syncSource), false, 'seeded sessions do not use AgentLoop.createAgent');
  assert.equal(/agents\.create\s*\(/.test(syncSource), false, 'imported history does not use the empty-Session create path');
  assert.equal(syncSource.includes('agents.createFromData('), true, 'imported history starts through createFromData');
  assert.equal(syncSource.includes('sessionData.create('), true, 'imported history is built as writable Session data first');
  assert.equal(/environments\??\.mainDirectory/.test(syncSource), true, 'workspace directories come from the default environment');
}

console.log('dsh-compat.test.mjs: all assertions passed');
