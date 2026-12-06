# Production readiness matrix (RBEAUTY)

Target: **Hostinger VPS + nginx + Postgres + Node API/worker + Next**.  
Constraint: storefront design / CMS visuals unchanged by this work.

Legend: **OK** · **Partial** · **Missing** · **N/A**

## Backend / APIs / infra

| Topic | Status | Notes |
| --- | --- | --- |
| Rate limiting | OK | PG token buckets |
| Caching | Partial | Next `unstable_cache` + tags |
| Load balancing | N/A | Single VPS |
| Reverse proxies | OK | `deploy/nginx.conf` sample |
| API gateways | N/A | BFF + `/api/v1` |
| CI/CD | OK | `.github/workflows/ci.yml` |
| Docker | OK | `deploy/docker-compose.yml` + Dockerfiles |
| Kubernetes | N/A | |
| Service discovery | N/A | |
| Circuit breakers | Partial | Outbox backoff; no HTTP CB lib |
| Timeouts | OK | API / BFF / PG |
| Retries + backoff | Partial | DB txn + outbox |
| Idempotency | OK | Checkout key |
| Queues / PubSub / EDA | Partial | Transactional outbox |
| Saga / distributed tx | Partial | Outbox |
| Dead letter queues | OK | Outbox DLQ |
| Cron | Partial | Worker intervals + backup cron sample |
| WebSockets / SSE / long poll | N/A | |

## Database / concurrency

| Topic | Status |
| --- | --- |
| Indexing / query care | OK / Partial |
| Connection pooling | OK |
| Replicas / sharding / multi-region | N/A |
| Optimistic locking | Partial (CMS draft version) |
| Pessimistic locking | OK |
| Advisory locks | OK |
| Deadlock retry | Partial |
| Memory / GC / backpressure | Partial (media queue depth) |

## Scaling / CDN

| Topic | Status |
| --- | --- |
| Autoscaling / H/V scale | N/A / runbook |
| CDN / edge / WAF | Partial — Cloudflare checklist in `RUNBOOK.md` |
| Cache invalidation | Partial (Next tags) |

## Deploy / release

| Topic | Status |
| --- | --- |
| Feature flags | Missing (env toggles only) |
| Blue-green / canary | N/A — rolling restart in `RUNBOOK.md` |
| Rollbacks | Documented (git + backup restore) |
| Health / live / ready | OK |

## Observability

| Topic | Status |
| --- | --- |
| Logging | OK (pino) |
| Metrics | OK (Prometheus `/metrics`) |
| Tracing | Missing |
| Alerts / SLO stubs | Partial — `ALERTS.md` |

## Security

| Topic | Status |
| --- | --- |
| Secrets | Partial (env validation; no vault) |
| IAM / RBAC | Partial (app roles) |
| OAuth / JWT | N/A (opaque sessions) |
| TLS | Partial — nginx + optional `PG_SSL` |
| WAF / DDoS | Partial — Cloudflare checklist |
| CORS / CSRF | OK / Partial |
| SQLi / XSS / SSRF | Partial (parameterized SQL, CSP) |

## Reliability

| Topic | Status |
| --- | --- |
| Migrations | OK |
| Backups / DR | OK — `BACKUP.md` + script |
| Chaos / multi-region / serverless | N/A |

## Verify locally

```bash
npm run verify
npm run test:integration   # needs Postgres
npm run test:e2e           # Playwright smoke against APP_URL
```
