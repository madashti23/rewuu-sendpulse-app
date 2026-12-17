import test from 'node:test';
import assert from 'node:assert/strict';

import { createWorker, exchangeCode, SERVICE_NAME, SERVICE_VERSION } from '../src/worker.js';
import { scanPublicCopy } from '../scripts/wording-scan.mjs';

const APP_ID = '11111111-2222-3333-4444-555555555555';
const SECRET = 'app-secret-value';
const USER_ID = '9b0f56dd-4f4d-4792-ae20-23f99659b69e';
const CLIENT_ID = 'client-id-value';
const CLIENT_SECRET = 'client-secret-value';

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

function makeKv() {
  const store = new Map();
  return {
    store,
    async get(key, type) {
      const value = store.get(key);
      if (value === undefined) return null;
      return type === 'json' ? JSON.parse(value) : value;
    },
    async put(key, value) {
      store.set(key, value);
    },
    async delete(key) {
      store.delete(key);
    },
  };
}

function makeWorker({ oauthStatus = 200, oauthBody } = {}) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init, body: init?.body ? JSON.parse(init.body) : null });
    if (oauthStatus !== 200) return jsonResponse(oauthBody ?? { result: false, error: 'Connect not found!' }, oauthStatus);
    return jsonResponse(oauthBody ?? {
      result: true,
      data: {
        id: USER_ID,
        user_id: 7043663,
        app_id: APP_ID,
        client_id: CLIENT_ID,
        client_secret: CLIENT_SECRET,
        created_at: '2026-01-10T15:50:20.000000Z',
        updated_at: '2026-01-10T15:50:20.000000Z',
      },
    });
  };
  const kv = makeKv();
  const env = { SENDPULSE_APP_ID: APP_ID, SENDPULSE_APP_SECRET: SECRET, SENDPULSE_KV: kv };
  return { worker: createWorker({ fetchImpl }), env, calls, kv };
}

test('health check reports service and configuration', async () => {
  const { worker, env } = makeWorker();
  const res = await worker.fetch(new Request('https://app.example/health'), env);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.service, SERVICE_NAME);
  assert.equal(body.version, SERVICE_VERSION);
  assert.equal(body.configured, true);
});

test('landing page mentions app name, Rewuu and privacy link', async () => {
  const { worker, env } = makeWorker();
  const res = await worker.fetch(new Request('https://app.example/'), env);
  assert.equal(res.status, 200);
  const text = await res.text();
  assert.match(text, /Rewuu Feedback Forms/);
  assert.match(text, /AI customer feedback software/);
  assert.match(text, /https:\/\/rewuu\.com\/privacy/);
});

test('install exchanges code and stores user keys', async () => {
  const { worker, env, calls, kv } = makeWorker();
  const res = await worker.fetch(new Request('https://app.example/install?code=abc123&lang=en'), env);
  assert.equal(res.status, 200);
  const text = await res.text();
  assert.match(text, /Rewuu Feedback Forms is connected/);

  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.sendpulse.com/market-service/oauth/authorize');
  assert.deepEqual(calls[0].body, { app_id: APP_ID, secret: SECRET, code: 'abc123' });

  const stored = JSON.parse(kv.store.get(`install:${USER_ID}`));
  assert.equal(stored.client_id, CLIENT_ID);
  assert.equal(stored.client_secret, CLIENT_SECRET);
  assert.equal(stored.user_id, 7043663);
});

test('install accepts the code in a POST form body', async () => {
  const { worker, env, calls } = makeWorker();
  const form = new URLSearchParams({ code: 'form-code' });
  const req = new Request('https://app.example/install', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: form,
  });
  const res = await worker.fetch(req, env);
  assert.equal(res.status, 200);
  assert.equal(calls[0].body.code, 'form-code');
});

test('install without a code explains where to open the app', async () => {
  const { worker, env, calls } = makeWorker();
  const res = await worker.fetch(new Request('https://app.example/install'), env);
  assert.equal(res.status, 400);
  assert.equal(calls.length, 0);
  assert.match(await res.text(), /Open this app from SendPulse/);
});

test('an expired code returns a clear error page', async () => {
  const { worker, env } = makeWorker({ oauthStatus: 422, oauthBody: { result: false, data: null, error: 'Connect not found!', code: 5 } });
  const res = await worker.fetch(new Request('https://app.example/install?code=expired'), env);
  assert.equal(res.status, 422);
  assert.match(await res.text(), /install link has expired/);
});

test('install reports missing app configuration', async () => {
  const { worker } = makeWorker();
  const res = await worker.fetch(new Request('https://app.example/install?code=abc123'), {});
  assert.equal(res.status, 500);
});

test('uninstall verifies keys and deletes the stored record', async () => {
  const { worker, env, kv } = makeWorker();
  await worker.fetch(new Request('https://app.example/install?code=abc123'), env);
  assert.ok(kv.store.has(`install:${USER_ID}`));

  const res = await worker.fetch(new Request('https://app.example/webhook/uninstall', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id: USER_ID, user_id: 7043663, app_id: APP_ID, client_id: CLIENT_ID, client_secret: CLIENT_SECRET }),
  }), env);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { ok: true });
  assert.equal(kv.store.has(`install:${USER_ID}`), false);
});

test('uninstall rejects a request with mismatched keys', async () => {
  const { worker, env, kv } = makeWorker();
  await worker.fetch(new Request('https://app.example/install?code=abc123'), env);
  const res = await worker.fetch(new Request('https://app.example/webhook/uninstall', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id: USER_ID, client_id: CLIENT_ID, client_secret: 'wrong' }),
  }), env);
  assert.equal(res.status, 403);
  assert.ok(kv.store.has(`install:${USER_ID}`));
});

test('uninstall is idempotent when the record is already gone', async () => {
  const { worker, env } = makeWorker();
  const res = await worker.fetch(new Request('https://app.example/webhook/uninstall', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ id: 'unknown-id', client_id: 'a', client_secret: 'b' }),
  }), env);
  assert.equal(res.status, 200);
});

test('unknown paths return 404 JSON', async () => {
  const { worker, env } = makeWorker();
  const res = await worker.fetch(new Request('https://app.example/nope'), env);
  assert.equal(res.status, 404);
});

test('exchangeCode handles a non-JSON error response', async () => {
  const result = await exchangeCode({
    fetchImpl: async () => new Response('bad gateway', { status: 502 }),
    oauthUrl: 'https://api.sendpulse.com/market-service/oauth/authorize',
    appId: APP_ID,
    secret: SECRET,
    code: 'x',
  });
  assert.equal(result.ok, false);
});

test('public copy passes the wording scan', async () => {
  const findings = await scanPublicCopy(new URL('..', import.meta.url).pathname);
  assert.deepEqual(findings, []);
});
