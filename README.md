# SubTrack

> **Your subscriptions. Your money. Your control.**

SubTrack is a cross-platform subscription management application (Android & iOS) built with React Native (Expo SDK 58), TypeScript, NativeWind, NestJS, Prisma, PostgreSQL, Redis/BullMQ, Supabase Auth, and Gemini AI.

> **Important Product Scope:** SubTrack is a subscription tracking and reminder application. It does **not** directly charge users for third-party services, cancel external subscriptions, hold bank credentials, or control payment mandates.

---

## Repository Structure

```text
subtrack/
├── mobile/          # Expo SDK 58 + Expo Router + NativeWind v4 cross-platform app
├── backend/         # NestJS 12 REST API + Prisma + BullMQ workers (Phase 2+)
├── infrastructure/  # Dockerfiles & Nginx configuration (Phase 2/6)
├── docs/            # Architecture, implementation plan, progress, release docs
├── .env.example     # Environment variable template (no real secrets)
└── README.md
```

---

## Quick Start (Phase 1 — Mobile App)

### Prerequisites
- Node.js `>= 20.18` (tested on `v24.16.0`)
- npm `>= 10`
- Expo Go app on Android/iOS, Android Emulator, iOS Simulator, or modern browser (Web preview)

### Setup
```bash
cd mobile
cp .env.example .env
npm install
```

### Run Development Server
```bash
cd mobile
npx expo start -c
```
- Press `a` for Android emulator, `i` for iOS simulator, or `w` for Web preview.
- Scan the QR code with Expo Go on a physical device.

### Verification Commands
```bash
cd mobile
npm run typecheck
npm run lint
npm test
```

---

## Documentation
- [Implementation Plan](docs/implementation-plan.md)
- [Progress Tracker](docs/progress.md)
