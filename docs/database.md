# SubTrack Database Architecture (PostgreSQL + Prisma ORM v7)

## Overview
SubTrack uses **PostgreSQL 16+** via **Prisma ORM v7 (`@prisma/adapter-pg`)** with a normalized relational schema located at [schema.prisma](file:///c:/Users/mmpli/Documents/Subscription%20Management/backend/prisma/schema.prisma).

## Key Design Decisions & Schema Improvements
1. **Exact Money Precision (`DECIMAL(12, 2)`)**: All monetary amounts (`Subscription.amount`, `PaymentHistory.amount`, `Budget.monthlyLimit`) use PostgreSQL `DECIMAL(12, 2)` rather than IEEE-754 floating-point types to prevent rounding drift.
2. **Calendar-Preserving Dates (`DATE`)**: Renewal and billing dates (`startDate`, `nextPaymentDate`, `trialEndDate`, `paidDate`) use PostgreSQL `DATE` columns (`@db.Date`) so user-chosen local dates remain invariant across timezones and daylight saving transitions, while audit timestamps (`createdAt`, `updatedAt`, `scheduledAt`, `sentAt`) use UTC `TIMESTAMP`.
3. **Structured Custom Intervals**: Instead of an untyped string or raw JSON blob for `customInterval`, `Subscription` stores strongly typed `custom_interval_every` (`INT`) and `custom_interval_unit` (`CustomIntervalUnit` enum: `DAYS | WEEKS | MONTHS | YEARS`), exposed cleanly in the REST API as `{ every, unit }`.
4. **Category Slugs + Colors**: `Category` adds `slug` (matching frontend category keys such as `entertainment`, `ai_tools`, `cloud_storage`) and `color` alongside `name` and `icon` so catalog lookups and analytics charts stay consistent across mobile and backend.
5. **Duplicate Prevention & Idempotency**:
   - `PaymentHistory` enforces `@@unique([subscriptionId, paidDate, status])` so duplicate manual payment confirmations cannot be inserted.
   - `Reminder` enforces `@@unique([subscriptionId, daysBefore])`.
   - `NotificationLog` enforces `idempotencyKey @unique` to guarantee at-most-once delivery per reminder window.
6. **Cascading User Deletion**: All user-owned tables (`subscriptions`, `payment_history`, `reminders`, `notification_devices`, `notification_logs`, `budgets`) reference `users.id` with `ON DELETE CASCADE`, enabling complete account deletion in a single transactional operation.
7. **Entitlement Readiness**: `User.plan_tier` (`FREE | PREMIUM`) supports freemium enforcement (10 active subscription limit on Free tier) without mixing SubTrack's own membership billing into tracked merchant subscriptions.

## Migration & Seeding Commands
```bash
cd backend
cp .env.example .env
npx prisma validate
npx prisma generate
npx prisma migrate deploy
npx prisma db seed
```
