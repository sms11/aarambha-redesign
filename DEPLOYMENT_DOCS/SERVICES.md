# Services Map

| Service | Container | Image | Prod port (127.0.0.1) | Local dev port | Depends on |
|---|---|---|---|---|---|
| Web app (Next.js 16, SSR + admin) | `aarambha-app` | built from `Dockerfile` | 5555 | 3000 | postgres, minio |
| Database | `aarambha-db` | `postgres:16-alpine` | 5552 | 5433 | — |
| Image storage (S3 API) | `aarambha-minio` | `minio/minio` | 5554 | 9000 | — |
| MinIO console | `aarambha-minio` | | 5553 | 9001 | — |
| Migration runner (on demand) | `migrate` (profile `tools`) | `Dockerfile` builder stage | — | — | postgres |

## Environment variables (`.env`, never committed)

| Variable | Used by | Notes |
|---|---|---|
| `DB_PASSWORD` | postgres, app | |
| `MINIO_ACCESS_KEY` / `MINIO_SECRET_KEY` | minio, app | |
| `JWT_SECRET` | app | Signs admin session cookies |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | seed | Initial admin user |
| `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` | app (**build time**) | Inlined into the browser bundle; passed as a Docker build arg. Without it the contact/admission forms cannot be submitted. |
| `RECAPTCHA_SECRET_KEY` | app (runtime) | Server-side verification |

Set in `docker-compose.prod.yml` (not secrets): `MINIO_PUBLIC_URL=https://beta.aarambha.school`,
`COOKIE_SECURE=true` (admin login only works over HTTPS).

Uploaded image URLs are stored in the database as full URLs
(`https://beta.aarambha.school/aarambha-uploads/<file>`). If the domain changes,
those rows must be rewritten.
