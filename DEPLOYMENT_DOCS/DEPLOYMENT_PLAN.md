# Deployment

## Where it runs

| | |
|---|---|
| **URL** | https://beta.aarambha.school (admin: `/admin/login`) |
| **Server** | `202.51.70.240` — Ubuntu, CCNepal (Kathmandu). Shared with other projects (NBA, absecure, brilliantcas). |
| **Login** | `ssh ubuntu@202.51.70.240` |
| **Code on server** | `/home/ubuntu/aarambha-redesign` (git checkout of this repo) |
| **DNS** | GoDaddy: `beta` A record → `202.51.70.240` |
| **TLS** | Let's Encrypt via certbot (auto-renews) |
| **Backups** | `~/aarambha-backups/` on the server (DB dump on every `deploy.sh` run) |

The old Vercel deployment (`aarambha-redesign.vercel.app`) predates the database
and admin panel and is no longer maintained.

## Architecture

```
Internet ─► nginx :443 (beta.aarambha.school)
              ├─ /                   ─► 127.0.0.1:5555  aarambha-app   (Next.js)
              └─ /aarambha-uploads/  ─► 127.0.0.1:5554  aarambha-minio (public image bucket)

aarambha-app ─► aarambha-db (Postgres 16) and aarambha-minio over the compose network
```

All container ports are bound to `127.0.0.1`. Nothing except nginx is reachable
from the internet. nginx config: `/etc/nginx/sites-available/aarambha.conf`
(the server also has `nba.conf` and a default-deny vhost — don't touch those).

## Deploying a change

```bash
ssh ubuntu@202.51.70.240
cd ~/aarambha-redesign
git pull
./deploy.sh
```

`deploy.sh` builds the image while the old app keeps serving, backs up the
database, runs `prisma migrate deploy`, ensures the MinIO bucket, then swaps
the app container.

> ⚠️ `./deploy.sh --seed` runs `prisma/seed.ts`, which **deletes all content and
> form submissions** before re-seeding. Only use it on a brand-new install.

### Rollback

```bash
docker images aarambha-redesign-app        # find a previous tag / image id
docker tag <image> aarambha-redesign-app:latest
docker compose -f docker-compose.prod.yml up -d app
# Database: pg_restore --clean from ~/aarambha-backups/db-*.dump if a migration must be undone
```

### Migrations only

The production image ships only the Prisma runtime, so migrations run from the
builder stage:

```bash
docker compose -f docker-compose.prod.yml --profile tools run --rm migrate
```

## Admin access to internal services (SSH tunnel)

```bash
ssh -L 5552:127.0.0.1:5552 -L 5553:127.0.0.1:5553 ubuntu@202.51.70.240
# Postgres:       localhost:5552  (user aarambha_user, DB aarambha)
# MinIO console:  http://localhost:5553
```

## First-time setup on a new server

1. Install Docker + Compose plugin, nginx, certbot.
2. `git clone https://github.com/sms11/aarambha-redesign.git && cd aarambha-redesign`
3. `./deploy.sh` → creates `.env` with random passwords; fill in the reCAPTCHA keys
   (site registered for `beta.aarambha.school`), then run `./deploy.sh --seed`.
4. Add the nginx vhost (see `/etc/nginx/sites-available/aarambha.conf` on the
   current server), then `sudo certbot --nginx -d beta.aarambha.school --redirect`.
