# SubTrack System Architecture

## Components
1. **Mobile Client (`mobile/`)**: React Native + Expo SDK 58 + Expo Router + NativeWind v4 + Zustand + TanStack Query. Stores Supabase session tokens in `expo-secure-store` and UI preferences in `AsyncStorage`.
2. **Backend API (`backend/`)**: Modular NestJS 12 REST API (`api/v1`) with Helmet security headers, strict CORS, global `ThrottlerGuard` rate limiting, `ValidationPipe` (`whitelist` + `forbidNonWhitelisted`), global `HttpExceptionFilter` (hiding internal stack/DB traces), and OpenAPI Swagger docs at `/api/docs`.
3. **Database (`PostgreSQL 16 + Prisma ORM v7`)**: Normalized relational schema with `DECIMAL(12,2)` money precision, `DATE` calendar-invariant billing dates, and `ON DELETE CASCADE` user isolation.
4. **Authentication (`Supabase Auth + NestJS Guard`)**: Mobile authenticates with Supabase; NestJS verifies JWT signatures via Supabase JWKS (`RS256`/`ES256`) or `SUPABASE_JWT_SECRET` (`HS256`) and maps `sub` (`supabaseUserId`) to internal `User.id`.
5. **Infrastructure (`docker-compose.yml`, `infrastructure/`)**: Containerized PostgreSQL 16, Redis 7, NestJS API (`Dockerfile.backend`), and Nginx reverse proxy template (`subtrack.conf`).
