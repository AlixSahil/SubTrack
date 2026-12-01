# SubTrack REST API Specification (Phase 2)

**Base URL:** `http://localhost:3000/api/v1`  
**Swagger UI:** `http://localhost:3000/api/docs`

All protected routes require an `Authorization: Bearer <supabase_access_token>` header verified by `SupabaseAuthGuard`. User IDs sent in request payloads or query parameters are rejected (`forbidNonWhitelisted`) or ignored; ownership is always derived from the verified `sub` claim.

---

## Implemented Endpoints (Phase 2)

### Health
- `GET /api/v1/health` — Public liveness and PostgreSQL connectivity status (`ok` / `degraded`).

### Auth
- `GET /api/v1/auth/me` — Returns authenticated user profile and plan entitlement (`activeSubscriptionsCount`, `activeLimit`).

### Users
- `GET /api/v1/users/profile` — Returns authenticated user profile.
- `PATCH /api/v1/users/profile` — Updates `name`, `preferredCurrency`, `timezone`, `notificationsEnabled`, `defaultReminderDays`, `onboardingCompleted`.
- `DELETE /api/v1/users/account` — Permanently deletes user account and cascades across all owned records.

### Categories & Catalog
- `GET /api/v1/categories` — Lists subscription categories (auto-seeds default categories if empty).
- `GET /api/v1/categories/catalog` — Returns the curated 14-service catalog (service name, category slug, brand color, default frequency — never assumes prices).

### Subscriptions
- `GET /api/v1/subscriptions` — Paginated list (`page`, `limit`, `status`, `categoryId`, `isTrial`, `search`, `sortBy`).
- `POST /api/v1/subscriptions` — Creates subscription or free trial with reminder preferences; enforces Free tier 10 active paid subscription cap.
- `GET /api/v1/subscriptions/:id` — Fetches single subscription scoped to authenticated user (`404` if not owned).
- `PATCH /api/v1/subscriptions/:id` — Updates subscription fields and syncs reminders.
- `POST /api/v1/subscriptions/:id/convert-trial` — Explicitly converts a free trial to `ACTIVE` and advances `nextPaymentDate`.
- `DELETE /api/v1/subscriptions/:id` — Deletes owned subscription.

### Billing & Payment History (Phase 3)
- `GET /api/v1/billing/upcoming` — Lists upcoming active renewals and ending trials within `days` (default 30) in the user's timezone.
- `GET /api/v1/billing/history` — Paginated recorded payment history (`subscriptionId`, `status` filters).
- `POST /api/v1/billing/:id/mark-paid` — Manually marks a renewal as `PAID`, `SKIPPED`, or `FAILED`, prevents duplicates (`409 Conflict`), and advances `nextPaymentDate` when `PAID` or `SKIPPED`.
- `GET /api/v1/payment-history` — Direct paginated access to payment history.
- `DELETE /api/v1/payment-history/:id` — Removes an owned payment history entry.

---

## Upcoming Endpoints (Phases 4–5)
- `GET /api/v1/calendar`
- `GET /api/v1/analytics/overview`, `GET /api/v1/analytics/categories`, `GET /api/v1/analytics/trends`
- `GET|POST|PATCH /api/v1/budget`
- `POST /api/v1/notifications/register-device`, `GET|PATCH /api/v1/notifications/preferences`
- `POST /api/v1/ai/chat`
- `GET /api/v1/export/subscriptions`, `GET /api/v1/export/payments`
