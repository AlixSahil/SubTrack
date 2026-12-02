# SubTrack — Master Implementation Plan

**Product:** SubTrack — Cross-Platform Subscription Manager (Android + iOS)  
**Tagline:** *Your subscriptions. Your money. Your control.*  
**Scope:** Tracking and reminder application for recurring subscriptions and free trials. SubTrack never initiates charges, holds payment credentials/mandates, or cancels external subscriptions automatically.

---

## 1. Architecture Overview

SubTrack uses a decoupled monorepo architecture:

- **`mobile/`**: Cross-platform mobile client built with React Native + Expo SDK 58 (Managed Workflow), Expo Router (file-based navigation), TypeScript (strict), NativeWind v4 + Tailwind CSS v3, Zustand (UI/session/demo state), TanStack Query (server state), React Hook Form + Zod (validated forms), Reanimated 4 (micro-interactions), and `react-native-gifted-charts` (SVG analytics charts).
- **`backend/`**: Modular NestJS 12 REST API (TypeScript) backed by PostgreSQL + Prisma ORM v7, Redis + BullMQ for timezone-aware scheduled reminder jobs, Supabase JWT verification (zero client-trusted user IDs), Swagger/OpenAPI v1 docs, rate limiting, and Gemini API integration (`@google/genai`) restricted strictly to authenticated user-scoped function calls.
- **`infrastructure/`**: Docker, Docker Compose (PostgreSQL, Redis, API, Worker, Nginx reverse proxy with TLS/rate-limit headers) for VPS deployment.
- **`docs/`**: Living architectural, database, API, deployment, App Store release, and progress documentation.

### Security Boundaries
1. Mobile stores only Supabase session tokens in `expo-secure-store` and non-sensitive UI preferences (theme, onboarding flags) in `AsyncStorage`.
2. Backend verifies Supabase JWTs on every protected endpoint via `JwtAuthGuard`, resolving internal `User.id` from `supabaseUserId` on the server.
3. Gemini API keys, service role keys, and database credentials live strictly in backend environment variables — never in `mobile/`.
4. Demo/mock subscription data is strictly isolated behind an explicit `demoMode` flag for Phase 1 UI development and offline preview, never mixed into production API repositories.

---

## 2. Dependency & Compatibility Matrix

Evaluated against npm registry on **2026-12-01**:

| Area | Selected Package & Version | Rationale & Compatibility Notes |
| --- | --- | --- |
| Mobile Framework | `expo@~58.1.0` (Expo SDK 58), `react@19.x`, `react-native@0.88.x` | Latest stable Expo SDK with Expo Router stable tabs/navigation and managed workflow support for EAS Build. |
| Styling | `nativewind@4.2.7` + `tailwindcss@^3.4.17` | Stable NativeWind v4 line patched for Reanimated 4 (`react-native-worklets`). NativeWind v5 (`5.0.0-rc.2`) is still RC and avoided for production stability. |
| Animations | `react-native-reanimated`, `react-native-worklets` (via `npx expo install`) | Required by Expo SDK 58 + NativeWind v4. Note: Do not add `react-native-reanimated/plugin` manually in `babel.config.js` when using `nativewind/babel`. |
| Icons | `lucide-react-native@^1.85.0` + `react-native-svg` | Supports React 19 and `react-native-svg` v15 across Android, iOS, and Web. |
| Charts | `react-native-gifted-charts@^1.4.83` + `react-native-svg` + `expo-linear-gradient` | **Alternative to `victory-native` (`43.1.1`):** `victory-native` v43 mandates `react-native-skia` (`>=2.15.5`), requiring heavier native binary size and special CanvasKit WASM config on Web. `react-native-gifted-charts` renders via standard `react-native-svg`, works identically across Android, iOS, and Web in Expo managed workflow, and supports Bar, Area/Line, and Donut charts cleanly. |
| Forms & Validation | `react-hook-form@^7.x`, `zod@^3.x` (or v4 compatible with `@hookform/resolvers`), `@hookform/resolvers` | Strict type-safe validation shared conceptually with backend DTOs. |
| State & Data | `zustand@^5.x`, `@tanstack/react-query@^5.x` | Lightweight client/theme/auth state + resilient API caching & offline states. |
| Backend Framework | `@nestjs/core@^12.6.3`, `@nestjs/common`, `@nestjs/swagger` | Production modular REST API with OpenAPI docs. |
| ORM & Database | `prisma@^7.10.1`, `@prisma/client@^7.10.1`, PostgreSQL 16+ | **Pinned to v7.10.1 stable:** bare `prisma@latest` currently resolves to `8.0.0-rc.36` (RC), and Prisma 6 is end-of-active-support. |
| Queues & Push | `@nestjs/bullmq@^12.0.2`, `bullmq@^6.7.10`, `ioredis@^6.1.0`, `expo-server-sdk@^8.0.0` | Persistent delayed jobs for renewal reminders, exponential retry backoff, idempotency, and chunked Expo Push dispatch. |
| Backend Testing | `vitest@^5.1.2` + `typescript` decorator transform + `@nestjs/testing` + `supertest` | **Alternative to Jest on NestJS 12:** NestJS 12 (`@nestjs/common@12.6.3`, `@nestjs/core@12.6.3`, `@nestjs/swagger@12.1.3`) ships as native ESM (`"type": "module"`), while mixed ecosystem plugins (`@nestjs/throttler@6.8.0`, `jwks-rsa@4.1.0` -> `jose`) rely on Node's `require(esm)` which Jest's VM module loader rejects. Vitest (matching NestJS 12's official `ts-esm` schematics) resolves ESM + CJS cleanly while preserving NestJS testing utilities and Supertest integration tests. Mobile keeps `jest` + `jest-expo`. |
| AI SDK (Phase 5) | `@google/genai@^3.6.1` | **Alternative to `@google/generative-ai` (`0.24.1`):** `@google/generative-ai` is legacy/deprecated; `@google/genai` is Google's official maintained SDK with function calling. |

---

## 3. Phased Execution Sequence

- **Phase 1 — Foundation and UI (Current):** Monorepo initialization, Expo SDK 58 + Expo Router + TypeScript + NativeWind v4 setup, full light/dark fintech design system, auth & onboarding screens, 5-tab navigation shell, interactive dashboard + subscriptions + calendar + insights + settings + secondary screens powered by isolated development/demo mode, verification via typecheck, lint, Jest tests, and live Expo Web preview.
- **Phase 2 — Backend and Database:** NestJS 12 scaffold, Prisma v7 schema & migrations (PostgreSQL), Supabase JWT guard, core modules (`auth`, `users`, `categories`, `subscriptions`, `health`), Swagger docs, Docker Compose for Postgres + Redis, backend unit & integration tests.
- **Phase 3 — Core Application Integration:** Connect `mobile/` via TanStack Query + `expo-secure-store` Supabase auth to NestJS API, service catalog, full CRUD forms, billing-cycle calculation engine (calendar-accurate month-end, leap years, custom intervals, monthly equivalent), payment history tracking (manual paid/skipped/failed with duplicate protection).
- **Phase 4 — Reminders and Calendar:** BullMQ delayed reminder worker, Expo Push token registration & invalid token cleanup, idempotent notification logs, timezone-aware reminder scheduling, full Calendar API integration and timezone tests.
- **Phase 5 — Insights and Premium Features:** Analytics overview/category/trend endpoints, monthly budget & threshold alerts, free trial lifecycle tracker, Gemini AI assistant (`@google/genai`) with strict user-scoped function tools, CSV export, and RevenueCat-ready freemium entitlement architecture (10 free active subscriptions limit).
- **Phase 6 — Production Readiness:** Comprehensive test suites, zero TS/lint errors, security audit, Nginx + production Docker Compose, EAS Build configuration (`eas.json`), app store assets, privacy/terms, and `docs/app-store-release.md`.

---

## 4. Phase 1 Checklist

- [x] Inspect workspace and verify local toolchain + npm package compatibility
- [x] Create monorepo folder structure (`mobile/`, `backend/`, `infrastructure/`, `docs/`) and root config (`.gitignore`, `.env.example`, `README.md`)
- [x] Initialize Expo SDK 58 TypeScript project in `mobile/` with Expo Router & NativeWind v4
- [x] Configure ESLint, Prettier, Jest (`jest-expo` / `@testing-library/react-native`), and TypeScript strict checking
- [x] Build design system tokens (`constants/theme.ts`, `tailwind.config.js`) supporting light & dark modes
- [x] Build reusable UI components (`ScreenContainer`, `Button`, `Input`, `Card`, `Badge`, `Modal`, `BottomSheet`, `Skeleton`, `EmptyState`, `Toast`, `ServiceAvatar`, `Header`)
- [x] Build authentication & onboarding screens (`Welcome`, `Sign In`, `Sign Up`, `Verify Email`, `Forgot Password`, 3-step `Onboarding`)
- [x] Build 5 bottom tabs (`Home`, `Subscriptions`, `Calendar`, `Insights`, `Settings`) with realistic isolated demo data & empty states
- [x] Build secondary screens (`Add/Edit Subscription` + Catalog picker, `Subscription Details`, `Monthly Budget`, `AI Assistant`, `Notification Settings`, `Account Security`, `Legal`)
- [x] Run `tsc --noEmit`, linter, Jest tests, and launch Expo app to verify every main screen visually and interactively
