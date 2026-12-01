import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    // Fallback used strictly for offline CLI `prisma generate`; runtime validates DATABASE_URL.
    url: process.env.DATABASE_URL ?? 'postgresql://localhost:5432/subtrack',
  },
});
