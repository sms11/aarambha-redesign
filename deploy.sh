#!/bin/bash
# Aarambha School — production deploy (Docker Compose on the self-hosted server).
#
#   ./deploy.sh           build + migrate + restart the app (safe to re-run)
#   ./deploy.sh --seed    ALSO run prisma/seed.ts — this DELETES all existing
#                         content and submissions. First install only.
#
# Secrets live in .env (never committed). See DEPLOYMENT_DOCS/HOW_TO_RUN.md.
set -euo pipefail
umask 077   # .env and DB dumps contain secrets: owner-only

COMPOSE="docker compose -f docker-compose.prod.yml"
SEED=false
[[ "${1:-}" == "--seed" ]] && SEED=true

echo "=========================================="
echo "  Aarambha School — Production Deployment"
echo "=========================================="

# ─── 1. Prerequisites ────────────────────────────────────────────────────────
if ! docker compose version &> /dev/null; then
  echo "Docker with the Compose plugin is required. Install it first:"
  echo "  https://docs.docker.com/engine/install/"
  exit 1
fi

# ─── 2. Environment ─────────────────────────────────────────────────────────
if [ ! -f .env ]; then
  DB_PASS=$(openssl rand -base64 24 | tr -dc 'a-zA-Z0-9' | head -c 32)
  MINIO_KEY=$(openssl rand -base64 24 | tr -dc 'a-zA-Z0-9' | head -c 20)
  MINIO_SECRET=$(openssl rand -base64 24 | tr -dc 'a-zA-Z0-9' | head -c 40)
  JWT=$(openssl rand -base64 48 | tr -dc 'a-zA-Z0-9' | head -c 64)
  ADMIN_PASS=$(openssl rand -base64 16 | tr -dc 'a-zA-Z0-9' | head -c 16)

  umask 077
  cat > .env << EOF
# Generated on $(date)
DB_PASSWORD=${DB_PASS}
MINIO_ACCESS_KEY=${MINIO_KEY}
MINIO_SECRET_KEY=${MINIO_SECRET}
JWT_SECRET=${JWT}
ADMIN_EMAIL=admin@aarambha.school
ADMIN_PASSWORD=${ADMIN_PASS}
# From https://www.google.com/recaptcha/admin (domain: beta.aarambha.school)
NEXT_PUBLIC_RECAPTCHA_SITE_KEY=
RECAPTCHA_SECRET_KEY=
EOF
  echo ".env created with random passwords. Admin password: ${ADMIN_PASS}"
  echo "Fill in the two RECAPTCHA_* values in .env, then re-run ./deploy.sh"
  exit 1
fi

for key in DB_PASSWORD MINIO_ACCESS_KEY MINIO_SECRET_KEY JWT_SECRET \
           NEXT_PUBLIC_RECAPTCHA_SITE_KEY RECAPTCHA_SECRET_KEY; do
  if ! grep -qE "^${key}=.+" .env; then
    echo "Missing value for ${key} in .env — aborting."
    exit 1
  fi
done
echo "✓ .env complete"

# ─── 3. Build (old app keeps serving until the swap) ─────────────────────────
$COMPOSE build app
$COMPOSE up -d postgres minio

# ─── 4. Back up the database, then migrate ───────────────────────────────────
mkdir -p ~/aarambha-backups
BACKUP=~/aarambha-backups/db-$(date +%Y%m%d-%H%M%S).dump
until docker exec aarambha-db pg_isready -U aarambha_user -d aarambha > /dev/null 2>&1; do sleep 2; done
docker exec aarambha-db pg_dump -U aarambha_user -d aarambha -Fc > "$BACKUP"
echo "✓ Database backed up to $BACKUP"

# Never falls back to `migrate dev` — that can reset the database.
$COMPOSE --profile tools run --rm migrate
echo "✓ Migrations applied"

if $SEED; then
  read -r -p "Seeding DELETES all site content and submissions. Type 'seed' to continue: " ok
  [[ "$ok" == "seed" ]] && $COMPOSE --profile tools run --rm migrate npx prisma db seed
fi

# ─── 5. MinIO bucket (idempotent) ────────────────────────────────────────────
set -a; source .env; set +a
docker exec aarambha-minio mc alias set local http://localhost:9000 "$MINIO_ACCESS_KEY" "$MINIO_SECRET_KEY" > /dev/null
docker exec aarambha-minio mc mb --ignore-existing local/aarambha-uploads > /dev/null
# Public read of individual objects only. The built-in "download" policy also
# grants s3:ListBucket, which lets anyone enumerate every uploaded file.
docker exec -i aarambha-minio sh -c 'cat > /tmp/public-read.json && mc anonymous set-json /tmp/public-read.json local/aarambha-uploads > /dev/null' << 'EOF'
{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"AWS":["*"]},"Action":["s3:GetObject"],"Resource":["arn:aws:s3:::aarambha-uploads/*"]}]}
EOF
echo "✓ MinIO bucket ready"

# ─── 6. Swap in the new app ──────────────────────────────────────────────────
$COMPOSE up -d app
echo ""
echo "✅ Deployed: https://beta.aarambha.school (admin: /admin/login)"
echo "   Logs: $COMPOSE logs -f app"
