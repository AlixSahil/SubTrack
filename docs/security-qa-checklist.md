# SubTrack — Security Audit & Pre-Release QA Checklist

---

## 1. Security Audit Matrix

| Control Area | Implementation Verification | Status |
| --- | --- | --- |
| **JWT Authentication & Ownership** | `SupabaseAuthGuard` verifies RS256/ES256 JWKS or HS256 JWT; `user.id` resolves server-side; client-supplied `userId` rejected (`forbidNonWhitelisted`). All subscription, payment history, notification device, budget, and export queries scope by `userId`. | Verified |
| **Secret Isolation** | `GEMINI_API_KEY`, `SUPABASE_JWT_SECRET`, `EXPO_ACCESS_TOKEN`, `DATABASE_URL`, and `REDIS_PASSWORD` exist solely in backend env vars (`env.validation.ts`). Zero matches for secret keys across `mobile/src/`. | Verified |
| **AI Assistant Data Scoping** | `AiService` restricts Gemini tools strictly to the authenticated user's database records, injects non-bank/non-usage system instructions, falls back safely when unconfigured, and limits `/api/v1/ai/chat` via `@Throttle({ default: { limit: 20, ttl: 60_000 } })`. | Verified |
| **CSV Formula Neutralization** | `escapeCsvCell` on both backend (`export.service.ts`) and mobile demo export (`csvExport.ts`) prefixes cells starting with `=`, `+`, `-`, `@`, `\t`, `\r` with `'`. | Verified |
| **HTTP Hardening & Rate Limiting** | NestJS uses `helmet`, `trust proxy = 1`, `x-powered-by` disabled, 1 MB JSON limit, `ValidationPipe` (`whitelist + forbidNonWhitelisted`), Swagger gated in production (`ENABLE_SWAGGER=false`), and global throttling (`THROTTLE_LIMIT=120`). | Verified |
| **Exception Safety** | `HttpExceptionFilter` maps Prisma `P2002` -> 409 and `P2025` -> 404 cleanly without returning raw SQL queries or stack traces. | Verified |
| **Token & Local Storage** | Mobile splits Supabase tokens across chunked encrypted `expo-secure-store` keys; non-sensitive UI/theme preferences stay in `AsyncStorage`. | Verified |
| **Production Containers** | `Dockerfile.backend` runs as non-root `node` user with `--omit=dev --ignore-scripts` and Node `HEALTHCHECK`; `docker-compose.prod.yml` binds API to `127.0.0.1:3000` and isolates Postgres/Redis on an internal bridge network. | Verified |

---

## 2. QA Verification Matrix

### Automated Checks Executed
- `backend/`: `npx prisma validate`, `npm run typecheck`, `npm run lint`, `npm run build`, `npm test` (unit tests across billing, timezone/DST, reminders, calendar, budget, analytics, export, AI, auth, payments, subscriptions), `npm run test:e2e` (Supertest HTTP & Swagger & validation tests with mocked `PrismaService`).
- `mobile/`: `npm run typecheck`, `npm run lint`, `npm test` (Jest mappers, billing/calendar projections, CSV exports, core & secondary screens), `npx expo export --platform web`.

### Manual Release Verification Needed With Live Infrastructure
Before public submission to Play Store & App Store:
1. Run `docker compose -f infrastructure/docker/docker-compose.prod.yml up -d` against live PostgreSQL 16 + Redis 7 and confirm real DB migrations, seeding, and BullMQ reminder delivery.
2. Test Google & Apple Sign-In flows on physical Android & iOS preview builds with live Supabase credentials.
3. Confirm physical-device Expo push delivery, notification tap deep-link into `/subscription/[id]`, and invalid token deactivation under real APNs/FCMv1 credentials.
4. Exercise live `POST /api/v1/ai/chat` against a real `GEMINI_API_KEY` and verify function calls + refusal of bank/usage questions.
