# Rewuu Feedback Forms — SendPulse app

Connect SendPulse with **Rewuu Feedback Forms** to share your feedback form link in your SendPulse emails and automation flows. Rewuu builds AI customer feedback software: Rewuu Feedback Forms turns questions into short, natural conversations, so customers answer in their own words and you follow up on what matters to them.

This repository is the SendPulse app integration: a zero-dependency Cloudflare Worker that implements the SendPulse Install URL and Uninstall URL, exchanges the SendPulse authorization code for the user's app keys, and stores them in Workers KV.

- App name: **Rewuu Feedback Forms**
- Developer: **Rewuu**
- Category: **Email marketing / CRM / Customer support / Automation**
- Support: madashti23@gmail.com
- Privacy policy: https://rewuu.com/privacy
- Monetization: Free
- License: MIT

## How it works

1. A SendPulse user clicks **Install** in the SendPulse App Directory and allows the requested permissions.
2. SendPulse sends a one-minute `code` to the Install URL: `POST https://rewuu-sendpulse.madashti23.workers.dev/install?code={code}&lang=en`.
3. The Worker exchanges the code at `POST https://api.sendpulse.com/market-service/oauth/authorize` with `{ app_id, secret, code }` and receives the user's app keys (`id`, `user_id`, `client_id`, `client_secret`).
4. The Worker stores `install:<id>` in Workers KV and shows a connected page with a link to Rewuu.
5. When the user uninstalls the app, SendPulse POSTs the user record to the Uninstall URL. The Worker checks `client_id` and `client_secret` against the stored record, deletes it, and responds `200 OK`.
6. Whenever the user opens the app from their SendPulse account, SendPulse sends a fresh code to the Install URL and the Worker refreshes the stored record.

### Routes

| Route | Method | Purpose |
| --- | --- | --- |
| `/` | GET | Landing page describing Rewuu Feedback Forms |
| `/health` | GET | JSON health check |
| `/install` | GET, POST | SendPulse Install URL — exchanges the code and stores app keys |
| `/webhook/uninstall` | POST | SendPulse Uninstall URL — verifies and deletes app keys |

## SendPulse API calls

| Purpose | Request |
| --- | --- |
| Exchange the install code | `POST https://api.sendpulse.com/market-service/oauth/authorize` with `{ "app_id", "secret", "code" }` |
| Uninstall notification | Inbound `POST` from SendPulse with `{ id, user_id, app_id, client_id, client_secret, created_at, updated_at }` |

The app requests the `emails` scope so it can work with the Email tool the user connects.

## Setup

1. Create a free SendPulse developer account at [sendpulse.com/partners/developer](https://sendpulse.com/partners/developer) and open **App directory**.
2. Click **+ Become developer** (developer name **Rewuu**), then **Add solution** → **Public app**.
3. Fill in the app information from [MARKETPLACE_LISTING.md](MARKETPLACE_LISTING.md) and upload `assets/icon-250x250.png`.
4. Set the URLs:
   - Install URL: `https://rewuu-sendpulse.madashti23.workers.dev/install`
   - Uninstall URL: `https://rewuu-sendpulse.madashti23.workers.dev/webhook/uninstall`
5. Save. Copy the **App ID** and **Secret key** from **App directory → Created → Edit**.
6. Deploy the Worker and set its secrets:

   ```bash
   npx wrangler deploy
   npx wrangler secret put SENDPULSE_APP_ID
   npx wrangler secret put SENDPULSE_APP_SECRET
   ```

7. Test the app from the SendPulse testing mode, then submit it for review.

## Configuration

`wrangler.toml` defines:

- `SENDPULSE_KV` — KV namespace holding `install:<id>` records.
- `REWUU_SITE_URL`, `REWUU_SIGNUP_URL`, `REWUU_PRIVACY_URL` — links shown on the Worker pages.
- `SENDPULSE_OAUTH_URL` — the SendPulse code-exchange endpoint.

Secrets (`SENDPULSE_APP_ID`, `SENDPULSE_APP_SECRET`) are set with `wrangler secret put` and are never committed to this repository. Stored user keys stay in Workers KV; uninstalling removes them.

## Development

```bash
npm test          # unit tests (node --test)
npm run scan:wording
npx wrangler dev
```

The test suite covers the health check, landing page, code exchange, POST body parsing, expired codes, missing configuration, uninstall verification, idempotent uninstall, and the public-wording check.

## Privacy

Rewuu Feedback Forms uses the SendPulse app keys only to connect your SendPulse account to Rewuu. See the privacy policy at https://rewuu.com/privacy. Questions: madashti23@gmail.com.
