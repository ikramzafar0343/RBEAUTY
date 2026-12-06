# Alert stubs (Prometheus)

Scrape the API on the private network only:

```yaml
# prometheus.yml fragment
scrape_configs:
  - job_name: rbeauty-api
    metrics_path: /metrics
    authorization:
      type: Bearer
      credentials: "<METRICS_TOKEN>"
    static_configs:
      - targets: ["127.0.0.1:5040"]
```

Without `METRICS_TOKEN`, `/metrics` answers loopback/private peers only.

## Suggested alerts

| Alert | Signal | Severity |
| --- | --- | --- |
| API down | `up == 0` or `/api/v1/health/ready` failing for 2m | page |
| High 5xx | HTTP 5xx rate > 2% for 5m | page |
| Pool pressure | waiting clients / pool saturation rising 5m | ticket |
| Outbox DLQ | dead-letter depth > 0 for 15m | ticket |
| Checkout failures | checkout failure counter spike | ticket |
| Disk / backup | backup cron exit ≠ 0 | ticket |

## SLOs (starting point)

| SLO | SLI | Target |
| --- | --- | --- |
| Availability | Successful non-5xx HTML+API (ex health) | 99.5% / 30d |
| Checkout | Successful checkout / attempts | 99% / 30d |
| Latency | API p99 (Prometheus histogram) | < 2s / 30d |

Error budget = 100% − SLO. Freeze risky deploys when budget is burned.
