/**
 * Rewuu Feedback Forms — SendPulse app (Cloudflare Worker, zero dependencies).
 *
 * Routes:
 *   GET  /                     landing page
 *   GET  /health               JSON health check
 *   GET|POST /install          SendPulse Install URL — receives ?code=... and exchanges it
 *                              for the user's app keys (client_id / client_secret)
 *   POST /webhook/uninstall    SendPulse Uninstall URL — verifies and deletes stored keys
 *
 * SendPulse sends a one-minute authorization code to the Install URL whenever a user
 * installs the app or opens it from their SendPulse account. The Worker exchanges that
 * code at https://api.sendpulse.com/market-service/oauth/authorize for the user's app
 * keys and stores them in Workers KV. On uninstall, SendPulse POSTs the user record;
 * the Worker checks client_id / client_secret and deletes the stored keys.
 */

export const SERVICE_NAME = 'rewuu-sendpulse';
export const SERVICE_VERSION = '1.0.0';
export const APP_NAME = 'Rewuu Feedback Forms';

export const REWUU_SITE_URL = 'https://rewuu.com';
export const REWUU_SIGNUP_URL = 'https://rewuu.com/signup';
export const REWUU_PRIVACY_URL = 'https://rewuu.com/privacy';
export const SUPPORT_EMAIL = 'madashti23@gmail.com';
export const GITHUB_REPO_URL = 'https://github.com/madashti23/rewuu-sendpulse-app';
export const DEFAULT_SENDPULSE_OAUTH_URL = 'https://api.sendpulse.com/market-service/oauth/authorize';

const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'content-security-policy':
    "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; base-uri 'none'; form-action 'none'",
};

function json(data, { status = 200 } = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

function html(markup, status = 200) {
  return new Response(markup, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      ...SECURITY_HEADERS,
    },
  });
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

const PAGE_STYLE = `
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
         background: #f6f7fb; color: #16181d; line-height: 1.55; }
  main { max-width: 720px; margin: 0 auto; padding: 56px 24px 72px; }
  .brand { display: flex; align-items: center; gap: 12px; margin-bottom: 28px; }
  .brand img { width: 44px; height: 44px; border-radius: 12px; }
  .brand span { font-weight: 700; font-size: 18px; letter-spacing: -0.01em; }
  .card { background: #fff; border: 1px solid #e4e6eb; border-radius: 18px; padding: 36px; box-shadow: 0 12px 32px rgba(20, 24, 40, 0.06); }
  h1 { margin: 0 0 12px; font-size: 32px; line-height: 1.18; letter-spacing: -0.02em; }
  h2 { margin: 22px 0 10px; font-size: 20px; letter-spacing: -0.01em; }
  ol.steps { margin: 0 0 20px; padding-left: 22px; color: #3a3f4b; }
  ol.steps li { margin-bottom: 8px; }
  p { margin: 0 0 14px; color: #3a3f4b; }
  ul { margin: 0 0 18px; padding-left: 20px; color: #3a3f4b; }
  li { margin-bottom: 6px; }
  .cta { display: inline-block; margin: 10px 0 6px; padding: 13px 22px; border-radius: 12px; background: #4f46e5;
         color: #fff; font-weight: 600; text-decoration: none; }
  .muted { color: #6b7280; font-size: 14px; }
  .status { display: inline-flex; align-items: center; gap: 8px; padding: 6px 12px; border-radius: 999px;
            background: #eef2ff; color: #3730a3; font-size: 14px; font-weight: 600; margin-bottom: 18px; }
  .ok { background: #ecfdf5; color: #065f46; }
  .err { background: #fef2f2; color: #991b1b; }
  a { color: #4f46e5; }
  footer { margin-top: 24px; color: #6b7280; font-size: 14px; }
`;

function page({ title, badge = 'Connected', status = 'ok', body, statusCode = 200 }) {
  return html(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)} — ${escapeHtml(APP_NAME)}</title>
<style>${PAGE_STYLE}</style>
</head>
<body>
<main>
  <div class="brand"><span>Rewuu</span></div>
  <div class="card">
    <div class="status ${status === 'ok' ? 'ok' : 'err'}">${escapeHtml(badge)}</div>
    <h1>${escapeHtml(title)}</h1>
    ${body}
  </div>
  <footer>Rewuu builds AI customer feedback software. <a href="${escapeHtml(REWUU_PRIVACY_URL)}">Privacy policy</a> · <a href="mailto:${escapeHtml(SUPPORT_EMAIL)}">${escapeHtml(SUPPORT_EMAIL)}</a></footer>
</main>
</body>
</html>`, statusCode);
}

function landingPage() {
  return page({
    title: 'Rewuu Feedback Forms for SendPulse',
    badge: 'SendPulse app',
    body: `
      <p>Rewuu Feedback Forms turns questions into short, natural conversations: customers answer in their own words and Rewuu follows up on what matters to them.</p>
      <p>Connect Rewuu Feedback Forms with SendPulse to share your feedback form link with your SendPulse audience.</p>
      <ul>
        <li>Share your Rewuu Feedback Forms link in SendPulse emails and automation flows</li>
        <li>Collect customer feedback in customers' own words</li>
        <li>Connect in a few clicks with your SendPulse account</li>
        <li>Free to install and use</li>
      </ul>
      <h2 id="how-it-works">How it works</h2>
      <ol class="steps">
        <li><strong>Install</strong> the app from the SendPulse App Directory and allow access to your SendPulse account.</li>
        <li><strong>Create a form</strong> in Rewuu Feedback Forms and copy its link.</li>
        <li><strong>Share it</strong> in your SendPulse emails, chatbots or automation flows.</li>
      </ol>
      <a class="cta" href="${escapeHtml(REWUU_SIGNUP_URL)}">Open Rewuu</a>
      <p class="muted">Install the app from the SendPulse App Directory. Need help? Email ${escapeHtml(SUPPORT_EMAIL)}.</p>`,
  });
}

function connectedPage() {
  return page({
    title: 'Rewuu Feedback Forms is connected',
    body: `
      <p>Your SendPulse account is connected to Rewuu Feedback Forms.</p>
      <p>Open Rewuu, create a feedback form and copy its link. Add the link to your SendPulse email campaign, chatbot or automation flow.</p>
      <a class="cta" href="${escapeHtml(REWUU_SIGNUP_URL)}">Open Rewuu</a>
      <p class="muted">You can close this window.</p>`,
  });
}

function expiredPage() {
  return page({
    title: 'This install link has expired',
    badge: 'Not connected',
    status: 'err',
    statusCode: 422,
    body: `
      <p>The authorization code from SendPulse is valid for one minute. Please install the app again from the SendPulse App Directory.</p>
      <p class="muted">Need help? Email ${escapeHtml(SUPPORT_EMAIL)}.</p>`,
  });
}

function missingCodePage() {
  return page({
    title: 'Open this app from SendPulse',
    badge: 'Install from SendPulse',
    status: 'err',
    statusCode: 400,
    body: `
      <p>This page is the Install URL for Rewuu Feedback Forms. Open the app from the SendPulse App Directory to connect your account.</p>
      <p class="muted">Need help? Email ${escapeHtml(SUPPORT_EMAIL)}.</p>`,
  });
}

function configErrorPage() {
  return page({
    title: 'Setup is not finished',
    badge: 'Not connected',
    status: 'err',
    statusCode: 500,
    body: `
      <p>The app is not configured yet. Please contact ${escapeHtml(SUPPORT_EMAIL)}.</p>`,
  });
}

async function readCode(request, url) {
  let code = url.searchParams.get('code') || '';
  if (code) return code.trim();
  if (request.method !== 'POST') return '';
  const type = (request.headers.get('content-type') || '').toLowerCase();
  try {
    if (type.includes('application/json')) {
      const body = await request.json();
      if (body && typeof body.code === 'string') code = body.code;
    } else {
      const form = await request.formData();
      const value = form.get('code');
      if (typeof value === 'string') code = value;
    }
  } catch {
    // Unparseable body: fall through with no code.
  }
  return code.trim();
}

/** Exchange the one-minute SendPulse code for the user's app keys. */
export async function exchangeCode({ fetchImpl, oauthUrl, appId, secret, code }) {
  const response = await fetchImpl(oauthUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ app_id: appId, secret, code }),
  });
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  if (!response.ok || !payload || payload.result !== true || !payload.data) {
    return { ok: false, status: response.status, error: payload?.error || 'connect_failed' };
  }
  return { ok: true, data: payload.data };
}

export function createWorker({ fetchImpl = fetch } = {}) {
  async function handleInstall(request, env) {
    const url = new URL(request.url);
    const code = await readCode(request, url);
    if (!code) return missingCodePage();

    const appId = env.SENDPULSE_APP_ID;
    const secret = env.SENDPULSE_APP_SECRET;
    if (!appId || !secret) return configErrorPage();

    const oauthUrl = env.SENDPULSE_OAUTH_URL || DEFAULT_SENDPULSE_OAUTH_URL;
    let result;
    try {
      result = await exchangeCode({ fetchImpl, oauthUrl, appId, secret, code });
    } catch {
      return page({
        title: 'Could not reach SendPulse',
        status: 'err',
        statusCode: 502,
        body: `<p>We could not connect to SendPulse right now. Please install the app again from the SendPulse App Directory.</p>
               <p class="muted">Need help? Email ${escapeHtml(SUPPORT_EMAIL)}.</p>`,
      });
    }
    if (!result.ok) return expiredPage();

    const record = {
      id: String(result.data.id ?? ''),
      user_id: result.data.user_id ?? null,
      app_id: result.data.app_id ?? null,
      client_id: String(result.data.client_id ?? ''),
      client_secret: String(result.data.client_secret ?? ''),
      created_at: result.data.created_at ?? null,
      updated_at: result.data.updated_at ?? null,
      connected_at: new Date().toISOString(),
    };
    if (record.id && env.SENDPULSE_KV) {
      await env.SENDPULSE_KV.put(`install:${record.id}`, JSON.stringify(record));
    }
    return connectedPage();
  }

  async function handleUninstall(request, env) {
    let body;
    try {
      body = await request.json();
    } catch {
      return json({ ok: false, error: 'invalid_json' }, { status: 400 });
    }
    if (!body || typeof body !== 'object') return json({ ok: false, error: 'invalid_body' }, { status: 400 });

    const id = typeof body.id === 'string' ? body.id : '';
    const clientId = typeof body.client_id === 'string' ? body.client_id : '';
    const clientSecret = typeof body.client_secret === 'string' ? body.client_secret : '';
    if (!id) return json({ ok: false, error: 'missing_id' }, { status: 400 });

    const key = `install:${id}`;
    let stored = null;
    if (env.SENDPULSE_KV) {
      try {
        stored = await env.SENDPULSE_KV.get(key, 'json');
      } catch {
        stored = null;
      }
    }
    if (stored && (stored.client_id !== clientId || stored.client_secret !== clientSecret)) {
      return json({ ok: false, error: 'verification_failed' }, { status: 403 });
    }
    if (stored && env.SENDPULSE_KV) {
      await env.SENDPULSE_KV.delete(key);
    }
    // Idempotent: deleting an already-removed connection is fine.
    return json({ ok: true });
  }

  return {
    async fetch(request, env = {}) {
      const url = new URL(request.url);
      const path = url.pathname.replace(/\/+$/, '') || '/';

      if (request.method === 'GET' && path === '/') return landingPage();
      if (request.method === 'GET' && path === '/health') {
        return json({
          ok: true,
          service: SERVICE_NAME,
          version: SERVICE_VERSION,
          configured: Boolean(env.SENDPULSE_APP_ID && env.SENDPULSE_APP_SECRET),
          time: new Date().toISOString(),
        });
      }
      if ((request.method === 'GET' || request.method === 'POST') && path === '/install') {
        return handleInstall(request, env);
      }
      if (request.method === 'POST' && path === '/webhook/uninstall') {
        return handleUninstall(request, env);
      }
      return json({ ok: false, error: 'not_found' }, { status: 404 });
    },
  };
}

export default createWorker();
