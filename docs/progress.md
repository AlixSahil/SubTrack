# SubTrack — Engineering Progress Log

**Current Phase:** Phase 2 Complete — Ready for Phase 3 (Core Application Integration)  
**Last Updated:** 2026-12-01

---

## Completed Tasks

### Phase 1 — Foundation and UI
- Created monorepo structure (`mobile/`, `backend/`, `infrastructure/`, `docs/`) and root docs/config.
- Built Expo SDK 58 mobile foundation with NativeWind v4, light/dark fintech design system, auth & onboarding screens, all 5 primary bottom tabs, and secondary screens.
- Verified Phase 1 via `tsc --noEmit`, `eslint`, `jest` (7/7), `expo export --platform web`, and live Expo Web verification at `http://localhost:8081`.
- Connected and pushed initial commit `181d444` to `https://github.com/AlixSahil/SubTrack.git` (`main`).

### Phase 2 — Backend and Database
- Configured NestJS 12 REST API (`backend/`) with TypeScript strict mode, ESLint, Helmet, CORS, 1MB body limits, global `ThrottlerGuard`, `ValidationPipe` (`whitelist` + `forbidNonWhitelisted`), global `HttpExceptionFilter`, and Swagger/OpenAPI at `/api/docs`.
- Defined full PostgreSQL + Prisma 7 schema (`backend/prisma/schema.prisma`) using `DECIMAL(12, 2)` for money, `@db.Date` for calendar dates, `ON DELETE CASCADE` user isolation, and unique constraints for `PaymentHistory` and `NotificationLog` idempotency.
- Validated schema (`npx prisma validate`), generated Prisma 7 client (`@prisma/adapter-pg` + `pg`), generated SQL migration [migration.sql](file:///c:/Users/mmpli/Documents/Subscription%20Management/backend/prisma/migrations/0001_init/migration.sql), and added category seed script [seed.ts](file:///c:/Users/mmpli/Documents/Subscription%20Management/backend/prisma/seed.ts).
- Added local dev infrastructure: [docker-compose.yml](file:///c:/Users/mmpli/Documents/Subscription%20Management/docker-compose.yml), [Dockerfile.backend](file:///c:/Users/mmpli/Documents/Subscription%20Management/infrastructure/docker/Dockerfile.backend), and [subtrack.conf](file:///c:/Users/mmpli/Documents/Subscription%20Management/infrastructure/nginx/subtrack.conf).
- Implemented Supabase JWT verification (`SupabaseJwtService` supporting HS256 & JWKS RS256/ES256, `SupabaseAuthGuard`, `@CurrentUser()`), `AuthModule`, `UsersModule` (profile & cascading account deletion), `CategoriesModule` (categories + catalog), `SubscriptionsModule` (paginated user-scoped CRUD, Free plan 10-active cap, explicit trial conversion), and `HealthModule`.
- Added [database.md](file:///c:/Users/mmpli/Documents/Subscription%20Management/docs/database.md), [architecture.md](file:///c:/Users/mmpli/Documents/Subscription%20Management/docs/architecture.md), and [api.md](file:///c:/Users/mmpli/Documents/Subscription%20Management/docs/api.md).

## Pending Tasks
- **Phase 3 — Core application integration:** Connect `mobile/` via Supabase Auth + TanStack Query to NestJS APIs, implement billing history & mark-paid/skipped/failed endpoints, and remove demo data dependency from authenticated flows.
- **Phase 4 — Reminders and calendar:** Configure Redis + BullMQ delayed reminder jobs, Expo Push token registration, worker delivery & invalid token cleanup, and full Calendar API.
- **Phase 5 — Insights and premium features:** Analytics API, budget endpoints & alerts, free trial lifecycle tracking, `@google/genai` backend AI assistant, CSV export, and RevenueCat-ready entitlements.
- **Phase 6 — Production readiness:** Full QA, security review, physical device testing, EAS Build, and `docs/app-store-release.md`.

## Key Architectural Decisions
1. **Prisma ORM `7.10.1` + `@prisma/adapter-pg`:** Configured with `prisma.config.ts` and CommonJS client output (`moduleFormat = "cjs"`).
2. **Backend Test Runner (`vitest` + TypeScript decorator transform):** NestJS 12 (`@nestjs/common@12.6.3`) ships as ESM (`"type": "module"`), while mixed ecosystem packages (`@nestjs/throttler@6.8.0`, `jwks-rsa@4.1.0` -> `jose`) invoke `require(esm)` which Jest's VM loader rejects. Switched backend unit & integration tests to Vitest (matching NestJS 12's `ts-esm` schematic defaults) using a pure TypeScript `transpileModule` Vite plugin (`emitDecoratorMetadata: true`) with `@nestjs/testing` and `supertest`, avoiding SWC native addon permissions issues.
3. **Database Execution Note:** Docker Desktop's engine daemon is not currently running on the host and no local `psql` binary is installed; therefore `prisma validate`, `prisma generate`, and `prisma migrate diff` SQL generation were executed and verified, while live Postgres `migrate deploy` and `db seed` await starting Docker (`docker compose up -d`).

## Known Issues / Notes
- E2E Supertest integration tests require `BypassSandbox: true` (outside sandbox) on Windows because binding ephemeral `127.0.0.1` loopback sockets is disallowed inside Standard Sandbox Mode.
