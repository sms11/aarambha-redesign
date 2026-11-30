# How to Run Locally

## Prerequisites
- Node.js 20+
- Docker (for Postgres and MinIO)

## Setup

```bash
npm install
docker compose up -d postgres minio      # Postgres on :5433, MinIO on :9000 (console :9001)
```

Create `.env.local` with:

```bash
DATABASE_URL=postgresql://postgres:postgres@localhost:5433/aarambha
MINIO_ENDPOINT=localhost
MINIO_PORT=9000
MINIO_ACCESS_KEY=...           # match docker-compose.yml
MINIO_SECRET_KEY=...
MINIO_BUCKET=aarambha-uploads
MINIO_USE_SSL=false
JWT_SECRET=any-long-random-string
ADMIN_EMAIL=admin@aarambha.school
ADMIN_PASSWORD=...
NEXT_PUBLIC_RECAPTCHA_SITE_KEY=...   # Google's test keys work for localhost
RECAPTCHA_SECRET_KEY=...
```

```bash
npx prisma migrate deploy
npx tsx prisma/seed.ts          # wipes and re-seeds the local database
npm run dev                     # http://localhost:3000
```

Production deployment: see `DEPLOYMENT_PLAN.md`.
