# Changelog

## 1.0.0 — 2026-12-17

- Initial public release of the Rewuu Feedback Forms SendPulse app.
- Cloudflare Worker implementing the SendPulse Install URL (`/install`) and Uninstall URL (`/webhook/uninstall`).
- Exchange of the one-minute SendPulse authorization code for app user keys, stored in Workers KV.
- Uninstall verification and cleanup, idempotent when the record is already gone.
- Landing page, health check, unit tests and public-wording scan.
- 250×250 app icon and 1600×900 screenshot.
