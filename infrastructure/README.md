# SubTrack Infrastructure (Phases 2 & 6)

Contains Dockerfiles (`infrastructure/docker/`), production Docker Compose (`infrastructure/docker/docker-compose.prod.yml`), and TLS-hardened Nginx reverse proxy configuration (`infrastructure/nginx/subtrack.conf`).

## Quick Reference

- **Local Development Stack (root directory):**
  ```bash
  docker compose up -d postgres redis
  ```
- **Production VPS Stack:**
  ```bash
  docker compose -f infrastructure/docker/docker-compose.prod.yml run --rm migrate
  docker compose -f infrastructure/docker/docker-compose.prod.yml up -d --build
  ```
- **Nginx Reverse Proxy:** Copy `infrastructure/nginx/subtrack.conf` to `/etc/nginx/sites-available/subtrack.conf`, replace `api.subtrack.example.com`, issue TLS certs with Certbot, and reload Nginx.

See [docs/deployment.md](../docs/deployment.md) for the complete production VPS runbook.
