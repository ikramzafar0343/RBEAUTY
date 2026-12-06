# RBEAUTY

Barber shop essentials — clippers, shears, styling products, tools and kits.

- Tagline: *Where Barbers Find Their Edge.*
- Hero: *Gear Up. Groom Better.*
- Palette: matte black `#111111` + white `#FFFFFF`

## Structure

```
RBEAUTY/
├── Frontend/   Next.js storefront + admin
├── Backend/    Node API + worker + local-dev scripts
├── Database/   PostgreSQL migrations
├── deploy/     Compose, nginx, backup/runbook (VPS)
└── e2e/        Playwright smoke (no design assertions)
```

Shared constants live in `Backend/src` and are mirrored to `Frontend/src`.  
`npm run check:shared` fails on drift (`--fix` copies Backend → Frontend).

## Local development

```bash
nvm use
npm install && npm install --prefix Backend && npm install --prefix Frontend
npm run db:local && npm run db:migrate && npm run seed:admin
npm run db:seed:catalog   # optional demo barber catalogue
npm run dev
```

- Shop: http://localhost:3000
- Admin: http://localhost:3000/admin/login

## Useful scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Local API + Next (+ local Postgres) |
| `npm run db:local` | Start local Postgres / write `.env` if missing |
| `npm run db:migrate` | Apply Database migrations |
| `npm run seed:admin` | Create admin from `SEED_ADMIN_*` |
| `npm run check:shared` | Backend ↔ Frontend constant sync |
| `npm run build` / `start` | Production build & run |
| `npm run test:e2e` | Playwright smoke against `APP_URL` |
| `docker compose -f deploy/docker-compose.yml up -d --build` | Prod-like stack |

Production ops: [`deploy/HOSTINGER.md`](deploy/HOSTINGER.md) (inspect live sites + deploy), [`deploy/RUNBOOK.md`](deploy/RUNBOOK.md), [`deploy/READINESS.md`](deploy/READINESS.md).
