# SubTrack REST API Specification

**Base URL:** `http://localhost:3000/api/v1`  
**Swagger UI:** `http://localhost:3000/api/docs`

All protected routes require an `Authorization: Bearer <supabase_access_token>` header verified by `SupabaseAuthGuard`. User IDs sent in request payloads or query parameters are rejected (`forbidNonWhitelisted`) or ignored; ownership is always derived from the verified `sub` claim.

---

## Implemented Endpoints (Phases 2–5)

### Health
- `GET /api/v1/health` — Public liveness and PostgreSQL connectivity status (`ok` / `degraded`).

### Auth
- `GET /api/v1/auth/me` — Returns authenticated user profile and plan entitlement (`activeSubscriptionsCount`, `activeLimit`).

### Users
- `GET /api/v1/users/profile` — Returns authenticated user profile.
- `PATCH /api/v1/users/profile` — Updates `name`, `preferredCurrency`, `timezone`, `notificationsEnabled`, `defaultReminderDays`, `onboardingCompleted`, and reschedules BullMQ reminders if timezone or notification preferences change.
- `DELETE /api/v1/users/account` — Removes queued reminder jobs, permanently deletes user account, and cascades across all owned records.

### Categories & Catalog
- `GET /api/v1/categories` — Lists subscription categories (auto-seeds default categories if empty).
- `GET /api/v1/categories/catalog` — Returns the curated 14-service catalog (service name, category slug, brand color, default frequency — never assumes prices).

### Subscriptions
- `GET /api/v1/subscriptions` — Paginated list (`page`, `limit`, `status`, `categoryId`, `isTrial`, `search`, `sortBy`).
- `POST /api/v1/subscriptions` — Creates subscription or free trial with reminder preferences, syncs BullMQ delayed jobs, and enforces Free tier 10 active paid subscription cap.
- `GET /api/v1/subscriptions/:id` — Fetches single subscription scoped to authenticated user (`404` if not owned).
- `PATCH /api/v1/subscriptions/:id` — Updates subscription fields and syncs BullMQ reminder jobs.
- `POST /api/v1/subscriptions/:id/convert-trial` — Explicitly converts a free trial to `ACTIVE`, advances `nextPaymentDate`, and reschedules reminders.
- `DELETE /api/v1/subscriptions/:id` — Cancels pending BullMQ jobs and deletes owned subscription.

### Billing & Payment History (Phase 3)
- `GET /api/v1/billing/upcoming` — Lists upcoming active renewals and ending trials within `days` (default 30) in the user's timezone.
- `GET /api/v1/billing/history` — Paginated recorded payment history (`subscriptionId`, `status` filters).
- `POST /api/v1/billing/:id/mark-paid` — Manually marks a renewal as `PAID`, `SKIPPED`, or `FAILED`, prevents duplicates (`409 Conflict`), advances `nextPaymentDate`, and reschedules reminder jobs when `PAID` or `SKIPPED`.
- `GET /api/v1/payment-history` — Direct paginated access to payment history.
- `DELETE /api/v1/payment-history/:id` — Removes an owned payment history entry.

### Calendar Projection (Phase 4)
- `GET /api/v1/calendar` — Projects recurring renewals (`RENEWAL`) and free trial end dates (`TRIAL_END`) within `year`/`month` or `startDate`/`endDate` (max 366-day window) using the user's IANA timezone, returning `monthExpectedTotal`, `renewalCount`, `trialEndingCount`, `days` (grouped with `dailyTotal`), and sorted `items`.

### Notifications & Devices (Phase 4)
- `POST /api/v1/notifications/register-device` — Validates and upserts an Expo push token (`ExponentPushToken[...]`), platform (`ANDROID|IOS|WEB`), `deviceName`, and IANA `timezone`.
- `GET /api/v1/notifications/devices` — Lists active push notification devices for the authenticated user.
- `DELETE /api/v1/notifications/devices/:id` — Unregisters/deletes an owned push notification device.
- `GET /api/v1/notifications/preferences` — Returns `notificationsEnabled`, `defaultReminderDays`, `timezone`, and registered `devices`.
- `PATCH /api/v1/notifications/preferences` — Updates notification preferences/timezone and triggers `rescheduleAllForUser` across BullMQ queues.
- `GET /api/v1/notifications/logs` — Lists recent reminder delivery logs (`PENDING`, `SENT`, `FAILED`, `SKIPPED`).

---

### Analytics (Phase 5)
- `GET /api/v1/analytics/overview?range=month|quarter|year` — Aggregated monthly/annual/period spend, category shares, top plans, free trials, budget health, and server-generated quantitative insights.
- `GET /api/v1/analytics/categories` — Category monthly and annual spending breakdown.
- `GET /api/v1/analytics/trends?months=6` — Chronological spending timeline combining recorded `PAID` payments and active baseline projections.

### Budget (Phase 5)
- `GET /api/v1/budget` — Returns configured monthly budget limit, warning/critical thresholds, remaining amount, utilization %, and health status (`healthy | warning | critical | exceeded`).
- `POST /api/v1/budget`, `PATCH /api/v1/budget` — Upserts monthly spending limit and validates `criticalThresholdPct > warningThresholdPct`.

### AI Assistant (Phase 5)
- `GET /api/v1/ai/status` — Reports server-side Gemini readiness (`geminiConfigured`, `model`, `scope`) without exposing API secrets.
- `POST /api/v1/ai/chat` — Accepts `message` + optional bounded `history`, executes user-scoped function calls via `@google/genai` (or server-grounded fallback if `GEMINI_API_KEY` is unconfigured), and strictly limits analysis to SubTrack records. Rate-limited to 20 requests/minute.

### Data Export (Phase 5)
- `GET /api/v1/export/subscriptions` — Streams RFC-4180 CSV export (`text/csv`) of tracked subscriptions with formula-injection neutralization.
- `GET /api/v1/export/payments` — Streams RFC-4180 CSV export (`text/csv`) of recorded payment history.
