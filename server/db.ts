import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../prisma/generated/prisma/client.ts';

// Prisma 7 no longer opens its own connection — a driver adapter is mandatory.
export const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  // Event form rather than log: ['query'] so we can COUNT statements, not just
  // read them. Counting is what makes the N+1 exercise objective. The listener
  // that does the counting and printing lives in plugins/logging.ts — importing
  // this module alone gets you a silent client.
  log: [{ emit: 'event', level: 'query' }],
});
