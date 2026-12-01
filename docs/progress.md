# SubTrack — Engineering Progress Log

**Current Phase:** Phase 3 Complete — Ready for Phase 4 (Reminders & Calendar)  
**Last Updated:** 2026-12-01

---

## Completed Tasks

### Phase 1 — Foundation and UI
- Created monorepo structure (`mobile/`, `backend/`, `infrastructure/`, `docs/`) and root docs/config.
- Built Expo SDK 58 mobile foundation with NativeWind v4, light/dark fintech design system, auth & onboarding screens, all 5 primary bottom tabs, and secondary screens.
- Pushed initial commit `181d444` to `https://github.com/AlixSahil/SubTrack.git` (`main`).

### Phase 2 — Backend and Database
- Built NestJS 12 REST API (`backend/`) with Prisma 7 schema (`DECIMAL(12, 2)`, `@db.Date`, cascading deletes), initial SQL migration `0001_init`, Supabase JWT auth verification (`SupabaseJwtService` + `SupabaseAuthGuard`), Users/Categories/Subscriptions/Health modules, Docker Compose, and OpenAPI Swagger docs (`/api/docs`).
- Pushed Phase 2 commit `2775c77` to `origin/main`.

### Phase 3 — Core Application Integration
- **Backend Billing & Payment History:**
  - Implemented `PaymentHistoryModule` (`GET /api/v1/payment-history`, `DELETE /api/v1/payment-history/:id`) and `BillingModule` (`GET /api/v1/billing/upcoming`, `GET /api/v1/billing/history`, `POST /api/v1/billing/:id/mark-paid`).
  - Added duplicate payment protection (`409 Conflict` + DB unique index), manual `PAID`/`SKIPPED`/`FAILED` confirmation, calendar-accurate next renewal advancement (`PAID`/`SKIPPED` only), and timezone-aware upcoming windows.
  - Added unit tests ([payment-history.service.spec.ts](file:///c:/Users/mmpli/Documents/Subscription%20Management/backend/src/payment-history/payment-history.service.spec.ts)) and Supertest integration tests ([app.e2e-spec.ts](file:///c:/Users/mmpli/Documents/Subscription%20Management/backend/test/app.e2e-spec.ts)).
- **Mobile API & Supabase Integration:**
  - Installed `@supabase/supabase-js` and built chunked `expo-secure-store` session persistence ([supabase.ts](file:///c:/Users/mmpli/Documents/Subscription%20Management/mobile/src/services/supabase.ts)) with `AppState` token refresh lifecycle in [_layout.tsx](file:///c:/Users/mmpli/Documents/Subscription%20Management/mobile/src/app/_layout.tsx).
  - Built typed REST API client with automatic Bearer attachment, 401 token refresh retry, and network/error handling ([apiClient.ts](file:///c:/Users/mmpli/Documents/Subscription%20Management/mobile/src/services/apiClient.ts), [subtrackApi.ts](file:///c:/Users/mmpli/Documents/Subscription%20Management/mobile/src/services/subtrackApi.ts)).
  - Created TanStack Query workspace hooks ([useSubTrackData.ts](file:///c:/Users/mmpli/Documents/Subscription%20Management/mobile/src/hooks/useSubTrackData.ts)) separating live authenticated NestJS queries from isolated Dev/Demo Mode, plus reusable [QueryStateBanner.tsx](file:///c:/Users/mmpli/Documents/Subscription%20Management/mobile/src/components/ui/QueryStateBanner.tsx) for network/session recovery.
  - Connected auth screens (`login`, `register`, `verify-email`, `forgot-password`, `onboarding`), tabs (`Home`, `Subscriptions`, `Calendar`, `Insights`, `Settings`), catalog picker, subscription CRUD forms, trial conversion, and payment history UI.

## Pending Tasks
- **Phase 4 — Reminders and calendar:** Redis + BullMQ delayed reminder worker, Expo Push token registration, idempotent `NotificationLog` delivery, dedicated backend `CalendarModule`, and timezone tests.
- **Phase 5 — Insights and premium features:** Backend `AnalyticsModule`, `BudgetModule` threshold alerts, free trial lifecycle tracking, `@google/genai` AI assistant with user-scoped functions, CSV export, and RevenueCat-ready entitlements.
- **Phase 6 — Production readiness:** Full QA, security review, physical device verification, EAS Build, and `docs/app-store-release.md`.

## Key Architectural Decisions
1. **Chunked `expo-secure-store` Supabase Storage Adapter:** Splits Supabase session JSON across `<1800`-byte SecureStore keys on iOS/Android (avoiding the 2048-byte native entry cap without storing unencrypted tokens in AsyncStorage) with `localStorage` fallback on Web.
2. **Strict Demo vs Live API Boundary:** `subtrackApi.ts` never fabricates API responses; Demo Mode stays strictly isolated inside `appStore` behind `isDemoMode`.

## Known Issues / Notes
- Live Supabase sign-in and NestJS backend synchronization require configuring `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_API_URL` in `mobile/.env` and running Docker Postgres + NestJS API (`backend/.env`).
