# Hostinger VPS — inspect live sites + deploy RBEAUTY

Domain: **rbeautyusa.com** (and `www.rbeautyusa.com`).  
RBEAUTY binds **localhost:3000** (Next) and **localhost:5000** (API). nginx terminates TLS and routes by `server_name`, so **other vhosts keep working** as long as you do not overwrite their configs or steal their ports.

---

## 1) SSH in

```bash
ssh root@YOUR_VPS_IP
# or: ssh USER@YOUR_VPS_IP
```

---

## 2) Master check — what already lives on this server

Run these **before** deploying. Copy the output somewhere safe.

### Who / OS / disk

```bash
hostnamectl
df -h
free -h
uptime
```

### Listening ports (avoid collisions)

```bash
ss -tulpn | grep -E ':80|:443|:3000|:5000|:5432|:8080|:8000' || true
```

If **3000** or **5000** are already taken, either stop that process or change RBEAUTY Compose ports and matching nginx upstreams.

### nginx sites (most Hostinger VPS stacks)

```bash
nginx -t
ls -la /etc/nginx/sites-enabled/ 2>/dev/null || true
ls -la /etc/nginx/conf.d/ 2>/dev/null || true
# Show every server_name already configured:
grep -R --line-number -E '^\s*server_name|listen\s' /etc/nginx/sites-enabled/ /etc/nginx/conf.d/ 2>/dev/null || true
```

### Apache (if used instead of / with nginx)

```bash
apache2ctl -S 2>/dev/null || httpd -S 2>/dev/null || true
ls -la /etc/apache2/sites-enabled/ 2>/dev/null || true
```

### Docker already running

```bash
docker ps --format 'table {{.Names}}\t{{.Image}}\t{{.Ports}}\t{{.Status}}' 2>/dev/null || true
docker compose ls 2>/dev/null || true
```

### Hostinger / panel web roots (common paths)

```bash
ls -la /var/www 2>/dev/null || true
ls -la /home 2>/dev/null || true
# Many Hostinger VPS installs put sites under:
ls -la /home/*/domains 2>/dev/null || true
ls -la /home/*/public_html 2>/dev/null || true
```

### TLS certs already issued

```bash
ls -la /etc/letsencrypt/live/ 2>/dev/null || true
certbot certificates 2>/dev/null || true
```

### Postgres already present?

```bash
ss -tulpn | grep 5432 || true
docker ps | grep -i postgres || true
systemctl status postgresql --no-pager 2>/dev/null || true
```

**Interpretation:** each existing site is usually one nginx/`server_name` (or Apache vhost) pointing at a folder or a local port. RBEAUTY adds **one more** `server_name` for `rbeautyusa.com` → `127.0.0.1:3000` / `:5000`. Do **not** delete or edit other site files under `sites-enabled`.

---

## 3) How RBEAUTY sits next to existing sites

```text
Internet → :443 nginx
              ├─ other-domain.com  → (existing root or port)   [unchanged]
              ├─ another.com       → (existing)                [unchanged]
              └─ rbeautyusa.com    → 127.0.0.1:3000 (Next)
                                     /api/* → 127.0.0.1:5000 (API)
```

Compose project name is `musafir` (containers like `musafir-backend-1`). Postgres can stay **inside Compose** on an **internal** network (publish `5432` only if you need host access; prefer not exposing it publicly).

---

## 4) First-time deploy (safe alongside other sites)

### A. Install prerequisites (once)

```bash
# Docker Engine + Compose plugin (if missing)
curl -fsSL https://get.docker.com | sh
docker --version
docker compose version

# git
apt-get update && apt-get install -y git
```

### B. Clone

```bash
mkdir -p /opt && cd /opt
git clone https://github.com/ikramzafar0343/RBEAUTY.git rbeauty
cd /opt/rbeauty
```

### C. Secrets (never commit)

```bash
cp Backend/.env.example Backend/.env
nano Backend/.env
```

Set at least:

```env
APP_URL=https://rbeautyusa.com
CORS_ORIGIN=https://rbeautyusa.com,https://www.rbeautyusa.com
SUPPORT_EMAIL=sales@rbeautyusa.com
EMAIL_FROM=RBEAUTY <sales@rbeautyusa.com>
HMAC_SIGNING_SECRET=<openssl rand -hex 32>
SESSION_SECRET=<openssl rand -hex 32>
POSTGRES_PASSWORD=<strong>
POSTGRES_APP_PASSWORD=<strong>
DATABASE_URL=postgresql://musafir_app:<POSTGRES_APP_PASSWORD>@postgres:5432/musafir
DATABASE_MIGRATE_URL=postgresql://musafir:<POSTGRES_PASSWORD>@postgres:5432/musafir
SEED_ADMIN_EMAIL=admin@rbeautyusa.com
SEED_ADMIN_PASSWORD=<strong 11+ chars>
ADMIN_PASSCODE=<4 digits, not 1234/0343>
```

Also export the same Postgres passwords for Compose, or put them in a root `.env` next to compose:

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
EOF
# edit real values:
nano deploy/.env
```

Update `deploy/postgres/init-roles.sql` password for `musafir_app` to match `POSTGRES_APP_PASSWORD` **before first** `postgres` volume create (or `ALTER ROLE` after).

### D. Start stack (does not touch other nginx sites yet)

```bash
cd /opt/rbeauty
# If 5432 is already used on the host, remove ports: "5432:5432" from deploy/docker-compose.yml first.
docker compose -f deploy/docker-compose.yml --env-file deploy/.env up -d --build
docker compose -f deploy/docker-compose.yml ps
curl -sS http://127.0.0.1:5000/health/live
curl -sS http://127.0.0.1:3000/healthz || curl -sS -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3000/
```

Seed admin (once):

```bash
docker compose -f deploy/docker-compose.yml --env-file deploy/.env exec backend \
  node dist/server/jobs/seed-admin.js
```

### E. nginx vhost — **add** file, do not replace others

```bash
cp /opt/rbeauty/deploy/nginx.conf /etc/nginx/sites-available/rbeautyusa.com.conf
ln -sf /etc/nginx/sites-available/rbeautyusa.com.conf /etc/nginx/sites-enabled/rbeautyusa.com.conf
# Edit SSL paths / enable HTTP→HTTPS when certs exist:
nano /etc/nginx/sites-available/rbeautyusa.com.conf
nginx -t && systemctl reload nginx
```

### F. TLS (certbot) — only for this domain

```bash
apt-get install -y certbot python3-certbot-nginx
certbot --nginx -d rbeautyusa.com -d www.rbeautyusa.com
nginx -t && systemctl reload nginx
```

### G. DNS

Point **A** records for `rbeautyusa.com` and `www` to this VPS IP (Cloudflare orange-cloud optional — see `RUNBOOK.md`).

---

## 5) Update / redeploy later

```bash
cd /opt/rbeauty
git fetch origin && git checkout main && git pull --ff-only
docker compose -f deploy/docker-compose.yml --env-file deploy/.env up -d --build
docker compose -f deploy/docker-compose.yml --env-file deploy/.env run --rm migrate
curl -sS http://127.0.0.1:5000/health/ready
```

---

## 6) Rollback

```bash
cd /opt/rbeauty
git log --oneline -5
git checkout <previous-sha>
docker compose -f deploy/docker-compose.yml --env-file deploy/.env up -d --build
# If a bad migration shipped: restore dump (BACKUP.md), then restart.
```

---

## 7) Do not

- Overwrite `/etc/nginx/nginx.conf` wholesale or delete other `sites-enabled` entries.
- Bind host `:80`/`:443` from Compose (nginx on the host owns those).
- Expose `/metrics` through nginx.
- Re-use weak example secrets in production.
