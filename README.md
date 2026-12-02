# SubTrack

> **Your subscriptions. Your money. Your control.**

SubTrack is a cross-platform subscription management application (Android & iOS) built with React Native (Expo SDK 58), TypeScript, NativeWind, NestJS 12, Prisma 7, PostgreSQL, Redis/BullMQ, Supabase Auth, and Gemini AI.

> **Important Product Scope:** SubTrack is a subscription tracking and reminder application. It does **not** directly charge users for third-party services, cancel external subscriptions, hold bank credentials, or control payment mandates.

---

## Repository Structure

```text
subtrack/
├── mobile/          # Expo SDK 58 + Expo Router + NativeWind v4 cross-platform app
├── backend/         # NestJS 12 REST API + Prisma 7 + BullMQ workers
├── infrastructure/  # Dockerfiles & Nginx reverse proxy templates
├── docs/            # Architecture, database, API, implementation plan, progress
├── docker-compose.yml
├── .env.example     # Environment variable template (no real secrets)
└── README.md
```

---

## Quick Start

### 1. Database & Redis (Docker)
```bash
docker compose up -d postgres redis
```

### 2. Backend API (`backend/`)
```bash
cd backend
cp .env.example .env
npm install
npx prisma generate
npx prisma migrate deploy
npx prisma db seed
npm run start:dev
```
- API base URL: `http://localhost:3000/api/v1`
- Swagger UI: `http://localhost:3000/api/docs`

Backend verification commands:
```bash
cd backend
npm run typecheck
npm run lint
npm run build
npm test
npm run test:e2e
```

### 3. Mobile App (`mobile/`)
```bash
cd mobile
cp .env.example .env
npm install
npx expo start -c
```

Mobile verification commands:
```bash
cd mobile
npm run typecheck
npm run lint
npm test
```

---

## Documentation
- [Implementation Plan](docs/implementation-plan.md)
- [Architecture](docs/architecture.md)
- [Database Architecture](docs/database.md)
- [REST API Specification](docs/api.md)
- [Production Deployment Runbook](docs/deployment.md)
- [App Store & Play Store Release Guide](docs/app-store-release.md)
- [Security Audit & QA Checklist](docs/security-qa-checklist.md)
- [Progress Tracker](docs/progress.md)
