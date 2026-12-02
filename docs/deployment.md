# SubTrack — Production VPS Deployment Runbook

This runbook documents deploying SubTrack's NestJS 12 REST API, BullMQ worker queues, PostgreSQL 16, Redis 7, and Nginx TLS reverse proxy onto a Linux VPS using Docker Compose.

---

## 1. Host Prerequisites

- Ubuntu 24.04 LTS (or Debian 12+) with Docker Engine & Docker Compose plugin.
- Nginx + Certbot (`sudo apt install nginx certbot python3-certbot-nginx`).
- Firewall (`ufw`) allowing only ports `22` (SSH), `80` (ACME/HTTP redirect), and `443` (HTTPS):
  ```bash
  sudo ufw allow OpenSSH
  sudo ufw allow 80/tcp
  sudo ufw allow 443/tcp
  sudo ufw enable
  ```
  > Keep PostgreSQL (`5432`) and Redis (`6379`) on internal Docker networks (`docker-compose.prod.yml`), never exposed on public interfaces.

---

## 2. Environment Configuration

1. Export production Compose credentials cleanly into a protected `.env` (or shell environment) at the repository root for `docker-compose.prod.yml`:
   ```env
   POSTGRES_USER=subtrack
   POSTGRES_PASSWORD=<strong-random-32-char-password>
   POSTGRES_DB=subtrack
   REDIS_PASSWORD=<strong-random-32-char-password>
   ```
2. Configure `backend/.env` based on `backend/.env.example`:
   - `NODE_ENV=production`
   - `ENABLE_SWAGGER=false`
   - `CORS_ORIGINS=https://app.yourdomain.com`
   - `SUPABASE_URL=https://<project>.supabase.co`
   - `SUPABASE_JWT_SECRET=<jwt-secret>`
   - `GEMINI_API_KEY=<server-only-gemini-key>`
   - `GEMINI_MODEL=gemini-2.5-flash`
   - `EXPO_ACCESS_TOKEN=<optional-expo-push-token>`

---

## 3. Database Migration & Service Startup

From the repository root:
```bash
# 1. Start PostgreSQL & Redis
docker compose -f infrastructure/docker/docker-compose.prod.yml up -d postgres redis

# 2. Apply Prisma migrations safely
docker compose -f infrastructure/docker/docker-compose.prod.yml run --rm migrate

# 3. Optional initial category seed
docker compose -f infrastructure/docker/docker-compose.prod.yml run --rm migrate npx prisma db seed

# 4. Build and start API + BullMQ reminder worker
docker compose -f infrastructure/docker/docker-compose.prod.yml up -d --build api
```

Verify container health locally:
```bash
curl -fsS http://127.0.0.1:3000/api/v1/health
```
Expected response: `{"status":"ok","database":"up",...}`.

---

## 4. Nginx & TLS Setup

1. Copy `infrastructure/nginx/subtrack.conf` to `/etc/nginx/sites-available/subtrack.conf` and replace `api.subtrack.example.com` with your API domain.
2. Enable the site and issue an SSL certificate via Certbot:
   ```bash
   sudo ln -s /etc/nginx/sites-available/subtrack.conf /etc/nginx/sites-enabled/
   sudo nginx -t && sudo systemctl reload nginx
   sudo certbot --nginx -d api.yourdomain.com
   ```
3. Nginx proxies `/api/` to `127.0.0.1:3000` with rate limiting (`20r/s`), `1m` max payload cap, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and forwarded client IP headers (`trust proxy` enabled in NestJS).

---

## 5. Backups & Operations

- **Nightly PostgreSQL backup cron:**
  ```bash
  docker exec subtrack-postgres-prod pg_dump -U subtrack -Fc subtrack > /var/backups/subtrack-$(date +%F).dump
  ```
- **Rolling updates:**
  ```bash
  git pull origin main
  docker compose -f infrastructure/docker/docker-compose.prod.yml run --rm migrate
  docker compose -f infrastructure/docker/docker-compose.prod.yml up -d --build api
  ```
- **Container logs:**
  ```bash
  docker compose -f infrastructure/docker/docker-compose.prod.yml logs -f --tail=100 api
  ```
