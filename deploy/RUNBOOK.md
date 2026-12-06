# Runbook (Hostinger VPS)

Domain: **rbeautyusa.com**. Full inspect + first deploy commands: [`HOSTINGER.md`](HOSTINGER.md).

## Processes

| Process | Container port | Host (srv2029499) | Command |
| --- | --- | --- | --- |
| Next frontend | 3000 | `127.0.0.1:3040` | Compose `frontend` |
| API | 5000 | `127.0.0.1:5040` | Compose `backend` |
| Outbox worker | — | — | Compose `worker` |
| nginx | — | 80 / 443 | `deploy/nginx.conf` → `sites-enabled` |

Prefer Compose: `docker compose -f deploy/docker-compose.yml --env-file deploy/.env up -d --build`.

## Health

- Liveness: `GET /api/v1/health/live` (API process up)
- Readiness: `GET /api/v1/health/ready` (DB + not draining)
- Frontend probe: `GET /healthz` (proxies backend readiness)
- Metrics: `GET /metrics` on API only (loopback / bearer token). **Never** nginx-proxy this path.

## Graceful drain / restart

1. Stop accepting traffic (nginx upstream down or Hostinger maintenance).
2. `SIGTERM` API → marks draining → `/health/ready` returns 503 → finishes in-flight work (`SHUTDOWN_TIMEOUT_MS`).
3. Restart worker after API if needed.
4. Confirm `/health/ready` 200 then re-enable nginx.

## Rolling restart (single VPS)

1. `git fetch && git checkout <sha>`
2. `npm ci` (Backend + Frontend) or rebuild Compose images
3. Run migrate one-shot
4. Restart worker → API → frontend
5. Smoke: home, product, checkout, admin login

## Rollback

1. Checkout previous known-good SHA.
2. If a migration shipped with the bad release: restore DB from pre-deploy dump (`BACKUP.md`).
3. Restart processes; verify health.

## Secrets checklist

- Rotate `HMAC_SIGNING_SECRET`, `SESSION_SECRET`, admin password + `ADMIN_PASSCODE` on first production cut.
- Production refuses weak/placeholder secrets (`Backend/src/lib/env.ts`).
- Keep Frontend and Backend HMAC/session secrets identical.
- Never commit `.env`.

## Cloudflare / CDN (recommended in front of Hostinger)

1. DNS orange-cloud for apex + `www`.
2. SSL/TLS mode **Full (strict)** once origin has a valid cert.
3. WAF managed rules + bot fight mode.
4. Cache rules: cache `/_next/static/*` and long-lived `/assets/*`; bypass HTML and `/api/*` / `/bff/*`.
5. Real IP: nginx uses `CF-Connecting-IP` (see `nginx.conf`).

## Incidents

1. Check `/health/ready`, API logs (pino JSON), worker logs.
2. Prometheus: 5xx rate, PG pool wait, outbox dead-letter depth (see `ALERTS.md`).
3. After mitigation: short postmortem (timeline, impact, root cause, action items).
