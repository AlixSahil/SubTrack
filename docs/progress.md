# SubTrack — Engineering Progress Log

**Current Phase:** Phase 4 Complete — Ready for Phase 5 (Insights & Premium Features)  
**Last Updated:** 2026-12-02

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
- Pushed Phase 3 commit `7eb2e98` to `origin/main`.

### Phase 4 — Reminders and Calendar
- **Backend Notifications, Reminders & BullMQ Queue:**
  - Configured Redis + BullMQ (`@nestjs/bullmq@12`, `bullmq@6`, `ioredis@6`) with validated env variables (`REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`, `EXPO_ACCESS_TOKEN`) in [env.validation.ts](file:///c:/Users/mmpli/Documents/Subscription%20Management/backend/src/config/env.validation.ts) and [app.module.ts](file:///c:/Users/mmpli/Documents/Subscription%20Management/backend/src/app.module.ts).
  - Implemented DST-safe, IANA timezone utilities in [timezone.util.ts](file:///c:/Users/mmpli/Documents/Subscription%20Management/backend/src/common/utils/timezone.util.ts) (`computeReminderScheduledAtUtc`, `getTodayInTimeZone`, `getTimeZoneOffsetMinutes`, `isValidTimeZone`).
  - Built `NotificationsModule` (`POST /notifications/register-device`, `GET /notifications/devices`, `DELETE /notifications/devices/:id`, `GET|PATCH /notifications/preferences`, `GET /notifications/logs`) and `ExpoPushService` (`expo-server-sdk@8`) with chunked delivery and `DeviceNotRegistered` token cleanup.
  - Built `RemindersModule` (`ReminderSchedulerService`, `ReminderProcessor`) scheduling delayed BullMQ jobs (`attempts: 3`, exponential backoff), deterministic `jobId` & `idempotencyKey` (`NotificationLog` guard preventing duplicate sends), and automatic rescheduling when subscriptions, payments, or user preferences change.
- **Backend Calendar Projection:**
  - Built `CalendarModule` (`GET /api/v1/calendar`) projecting active recurring billing dates (`projectRecurringDatesInWindow`, anchor-preserving across month lengths) and `TRIAL_END` dates within requested month or date range.
- **Mobile Push & Calendar Integration:**
  - Built Expo Notifications handler, permission/token acquisition, Android channel setup, and tap-to-open subscription deep link listener in [pushNotifications.ts](file:///c:/Users/mmpli/Documents/Subscription%20Management/mobile/src/services/pushNotifications.ts) and [_layout.tsx](file:///c:/Users/mmpli/Documents/Subscription%20Management/mobile/src/app/_layout.tsx).
  - Updated `notifications-settings.tsx` to display/manage registered backend push devices, sync current device token, and inspect recent delivery logs; updated `calendar.tsx` to load backend `GET /api/v1/calendar` when live and project recurring future months in Demo Mode cleanly.
- **Phase 4 Testing:** Added timezone & DST unit tests ([timezone.util.spec.ts](file:///c:/Users/mmpli/Documents/Subscription%20Management/backend/src/common/utils/timezone.util.spec.ts)), reminder scheduler & processor tests ([reminders.spec.ts](file:///c:/Users/mmpli/Documents/Subscription%20Management/backend/src/reminders/reminders.spec.ts)), calendar projection tests ([calendar.service.spec.ts](file:///c:/Users/mmpli/Documents/Subscription%20Management/backend/src/calendar/calendar.service.spec.ts)), expanded Supertest e2e coverage ([app.e2e-spec.ts](file:///c:/Users/mmpli/Documents/Subscription%20Management/backend/test/app.e2e-spec.ts)), and mobile projection/screen tests.

## Pending Tasks
- **Phase 5 — Insights and premium features:** Backend `AnalyticsModule`, `BudgetModule` threshold alerts, free trial lifecycle tracking, `@google/genai` AI assistant with user-scoped functions, CSV export, and RevenueCat-ready entitlements.
- **Phase 6 — Production readiness:** Full QA, security review, physical device verification, EAS Build, and `docs/app-store-release.md`.

## Key Architectural Decisions
1. **Chunked `expo-secure-store` Supabase Storage Adapter:** Splits Supabase session JSON across `<1800`-byte SecureStore keys on iOS/Android (avoiding the 2048-byte native entry cap without storing unencrypted tokens in AsyncStorage) with `localStorage` fallback on Web.
2. **Strict Demo vs Live API Boundary:** `subtrackApi.ts` never fabricates API responses; Demo Mode stays strictly isolated inside `appStore` behind `isDemoMode`.
3. **Deterministic Idempotent Reminders (`jobId` + `NotificationLog`):** Each scheduled reminder derives deterministic keys `reminder_<subId>_<dueDate>_<daysBefore>` and `notif_<subId>_<dueDate>_<daysBefore>` so rescheduling removes stale jobs cleanly and retries never double-notify. In `NODE_ENV=test`, BullMQ Redis sockets are omitted so Supertest suites run offline against mocked Prisma without requiring a live Redis server.
4. **Anchor-Preserving Calendar Recurrence Projection:** Recurring dates are projected via `anchorDate + cycleIndex * period` rather than iteratively mutating clamped dates, keeping month-end schedules accurate across short months (e.g. Jan 31 -> Feb 28 -> Mar 31).

## Known Issues / Notes
- Live Supabase sign-in and NestJS backend synchronization require configuring `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_API_URL` in `mobile/.env` and running Docker Postgres + NestJS API (`backend/.env`).
