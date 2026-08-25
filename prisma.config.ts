// Prisma 7 requires this file. The migrate/introspect connection URL now lives
// here rather than being read out of schema.prisma at CLI time.
import { defineConfig, env } from 'prisma/config';

// The prisma CLI does not get our `--env-file` flag, and Prisma 7 no longer
// auto-loads .env. process.loadEnvFile is stdlib on Node 20.12+ — no dotenv needed.
process.loadEnvFile('.env');

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'node prisma/seed.ts',
  },
  datasource: {
    url: env('DATABASE_URL'),
  },
});
