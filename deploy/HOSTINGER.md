# Hostinger VPS — inspect live sites + deploy RBEAUTY

Domain: **rbeautyusa.com** (and `www.rbeautyusa.com`).  
RBEAUTY binds **127.0.0.1:3040** (Next) and **127.0.0.1:5040** (API) so it does **not** collide with zermae (`3000`/`5000`) or musafir (`3020`/`5010`). nginx terminates TLS and routes by `server_name` — other vhosts stay untouched.

## Snapshot for srv2029499 (already inspected)

| Site | nginx vhost | App ports |
| --- | --- | --- |
| zermae.com | `sites-enabled/zermae.com` | `127.0.0.1:3000`, `:5000` |
| musafirss.store | `sites-enabled/musafirss.store` | `127.0.0.1:3020`, `:5010` |
| marhas.pk | `sites-enabled/marhas.pk` | `127.0.0.1:5080` |
| greentechagency.com | `sites-enabled/greentechagency` | static under `/var/www` |
| **rbeautyusa.com** (new) | add `rbeautyusa.com.conf` | **`:3040` / `:5040`** |

You are already logged in as `root@srv2029499` — do **not** run `ssh root@YOUR_VPS_IP` again.

---

## 1) How RBEAUTY sits next to existing sites

```text
Internet → :443 nginx
              ├─ zermae.com           → 127.0.0.1:3000 / :5000   [unchanged]
              ├─ musafirss.store      → 127.0.0.1:3020 / :5010   [unchanged]
              ├─ marhas.pk            → 127.0.0.1:5080           [unchanged]
              ├─ greentechagency.com  → /var/www/...             [unchanged]
              └─ rbeautyusa.com       → 127.0.0.1:3040 (Next)
                                       /api/* → 127.0.0.1:5040 (API)
```

Compose project name is `rbeauty` (containers like `rbeauty-backend-1`). Postgres stays **inside Compose** on the internal network — host `:5432` is already taken by system Postgres and must **not** be published.

---

## 2) First-time deploy (paste on the VPS)

### A. Clone

```bash
mkdir -p /opt && cd /opt
git clone https://github.com/ikramzafar0343/RBEAUTY.git rbeauty
cd /opt/rbeauty
```

### B. Secrets (never commit)

```bash
cd /opt/rbeauty
cat > deploy/.env <<'EOF'
APP_URL=https://rbeautyusa.com
CORS_ORIGIN=https://rbeautyusa.com,https://www.rbeautyusa.com
POSTGRES_PASSWORD=CHANGE_ME
POSTGRES_APP_PASSWORD=CHANGE_ME
HMAC_SIGNING_SECRET=replace-with-64-char-hmac-signing-secret-value-not-a-real-secret
SESSION_SECRET=replace-with-64-char-session-secret-value-not-a-real-secret
SUPPORT_EMAIL=sales@rbeautyusa.com
EMAIL_FROM=RBEAUTY <sales@rbeautyusa.com>
SEED_ADMIN_EMAIL=admin@rbeautyusa.com
SEED_ADMIN_PASSWORD=CHANGE_ME_STRONG_11plus
ADMIN_PASSCODE=4827
SECRETS_ENCRYPTION_KEY=replace-with-openssl-rand-hex-32
# Order/support notifications (without one of these, every notification is skipped)
SMTP_HOST=
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=
SMTP_PASS=
WHATSAPP_PROVIDER=auto
ULTRAMSG_INSTANCE_ID=
ULTRAMSG_TOKEN=
EOF
nano deploy/.env
```

Generate real secrets:

```bash
openssl rand -hex 32   # HMAC_SIGNING_SECRET
openssl rand -hex 32   # SESSION_SECRET
openssl rand -hex 24   # POSTGRES_PASSWORD
openssl rand -hex 24   # POSTGRES_APP_PASSWORD
openssl rand -hex 32   # SECRETS_ENCRYPTION_KEY (encrypts Stripe / AI keys saved in admin)
```

`deploy/postgres/init-roles.sh` creates `musafir_app` with `POSTGRES_APP_PASSWORD` on the **first** `postgres` volume boot. For an existing volume, run `ALTER ROLE musafir_app PASSWORD ...` yourself.

Also sync Backend/.env if you seed/admin tools expect it:

```bash
cp Backend/.env.example Backend/.env
# copy the same secrets into Backend/.env (DATABASE_* host = postgres)
nano Backend/.env
```

### C. Start stack (does not touch other nginx sites)

```bash
cd /opt/rbeauty
docker compose -f deploy/docker-compose.yml --env-file deploy/.env up -d --build
docker compose -f deploy/docker-compose.yml ps
curl -sS http://127.0.0.1:5040/api/v1/health/live
curl -sS -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3040/
```

Seed admin (once):

```bash
docker compose -f deploy/docker-compose.yml --env-file deploy/.env exec backend \
  node dist/server/jobs/seed-admin.js
```

### D. nginx vhost — **add** file, do not replace others

```bash
cp /opt/rbeauty/deploy/nginx.conf /etc/nginx/sites-available/rbeautyusa.com.conf
ln -sf /etc/nginx/sites-available/rbeautyusa.com.conf /etc/nginx/sites-enabled/rbeautyusa.com.conf
nginx -t && systemctl reload nginx
```

### E. TLS (certbot) — only for this domain

DNS A records for `rbeautyusa.com` + `www` must already point at this VPS.

```bash
apt-get install -y certbot python3-certbot-nginx
certbot --nginx -d rbeautyusa.com -d www.rbeautyusa.com
nginx -t && systemctl reload nginx
```

---

## 3) Update / redeploy later

```bash
cd /opt/rbeauty
C="docker compose -f deploy/docker-compose.yml --env-file deploy/.env"
git fetch origin && git checkout main && git pull --ff-only
$C config -q                     # fails early if deploy/.env is missing a required value
mkdir -p /var/backups/rbeauty
$C exec -T postgres pg_dump -U musafir -Fc musafir > /var/backups/rbeauty/pre-deploy-$(date -u +%Y%m%dT%H%M%SZ).dump
$C build                         # build first, so migrate runs the NEW migrations
$C run --rm migrate && $C up -d  # restart only if migrations succeeded
curl -sS http://127.0.0.1:5040/api/v1/health/ready
```

---

## 4) Rollback

```bash
cd /opt/rbeauty
git log --oneline -5
git checkout <previous-sha>
docker compose -f deploy/docker-compose.yml --env-file deploy/.env up -d --build
# If a bad migration shipped: restore dump (BACKUP.md), then restart.
```

---

## 5) Do not

- Overwrite `/etc/nginx/nginx.conf` wholesale or delete other `sites-enabled` entries.
- Bind host `:80`/`:443` from Compose (nginx on the host owns those).
- Publish host `:5432` (already used by system Postgres).
- Expose `/metrics` through nginx.
- Re-use weak example secrets in production.

---

## 6) Optional re-check (already done once)

```bash
ss -tulpn | grep -E ':80|:443|:3000|:5000|:3020|:5010|:3040|:5040|:5432'
nginx -t
grep -R -E 'server_name|listen' /etc/nginx/sites-enabled/ /etc/nginx/conf.d/ 2>/dev/null
docker ps
ls /etc/letsencrypt/live/ 2>/dev/null
```
