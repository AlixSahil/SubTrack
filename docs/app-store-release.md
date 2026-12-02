# SubTrack — Mobile App Store & Play Store Release Guide

This guide covers building, signing, and releasing **SubTrack** (`com.subtrack.app`) to Google Play Console and Apple App Store Connect / TestFlight using Expo EAS Build & Submit.

---

## 1. Prerequisites & Configuration

- Expo account with access to `eas-cli` (`npm install -g eas-cli` or `npx eas-cli`).
- Apple Developer Program account (for iOS / TestFlight / App Store Connect).
- Google Play Console developer account (for Android `.aab` internal/production tracks).
- Production backend HTTPS URL (`https://api.yourdomain.com/api/v1`) and Supabase Auth project configured.

### Configure EAS Project ID & Public Environment
1. Initialize EAS in `mobile/`:
   ```bash
   cd mobile
   eas login
   eas init
   ```
   `eas init` sets `expo.extra.eas.projectId` inside `mobile/app.json`, enabling Expo Push Notifications across production Android/iOS builds.
2. Set non-secret public variables in EAS Environment Variables (`eas env:create`) for `production` and `preview` profiles:
   - `EXPO_PUBLIC_API_URL`
   - `EXPO_PUBLIC_SUPABASE_URL`
   - `EXPO_PUBLIC_SUPABASE_ANON_KEY`
   - `EXPO_PUBLIC_APP_ENV=production`
   > **CRITICAL:** Never place `GEMINI_API_KEY`, `SUPABASE_JWT_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, or `DATABASE_URL` in EAS mobile env vars.

---

## 2. Store Credentials & Push Setup

- **Android (FCMv1 for Expo Push):**
  1. Create a Firebase project, register Android package `com.subtrack.app`, and download the service account JSON for FCMv1.
  2. Upload the FCM service account key via `eas credentials` -> Android -> Push Notifications.
- **iOS (APNs + Sign in with Apple):**
  1. Let EAS manage Distribution Certificate, Provisioning Profile, and APNs Key automatically during `eas build`.
  2. Ensure **Sign in with Apple** capability is enabled on the `com.subtrack.app` App ID in Apple Developer Portal if Apple OAuth is enabled in Supabase.

---

## 3. Build & Distribution Commands (`mobile/eas.json`)

```bash
cd mobile

# Preview internal APK (Android) + Simulator/AdHoc (iOS)
eas build --platform android --profile preview
eas build --platform ios --profile preview

# Production signed builds (Android App Bundle .aab + iOS Store Archive .ipa)
eas build --platform all --profile production
```

Submit to TestFlight and Google Play Internal Testing:
```bash
eas submit --platform ios --profile production
eas submit --platform android --profile production
```

---

## 4. App Store Review & Privacy Disclosures

### Product Scope Note for Reviewers
Include the following note in **App Review Information**:
> *"SubTrack is a manual subscription tracker and reminder companion. Users manually record subscriptions, amounts, billing cycles, budgets, and reminder schedules, and may confirm payments as paid/skipped in their personal log. SubTrack never connects to bank accounts, never processes third-party payments, and never automatically cancels external merchant subscriptions."*

### Privacy & Data Safety Checklist
- **Collected Data (Linked to User Identity):** Name, email address (Supabase Auth account management), user-entered subscription records & payment logs, push notification device token (`NotificationDevice`), and user-scoped AI prompts sent to `/api/v1/ai/chat`.
- **Not Collected:** Financial account numbers, credit/debit card details, bank credentials, advertising IDs, precise GPS location.
- **Encryption Disclosure:** `ITSAppUsesNonExemptEncryption: false` is declared in `mobile/app.json` (uses standard TLS/HTTPS and OS SecureStore only).
- **Account Deletion:** In-app account deletion is immediately available at **Settings -> Account security / Delete account**, calling `DELETE /api/v1/users/account` and cascading across all user records.
