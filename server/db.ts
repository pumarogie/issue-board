import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../prisma/generated/prisma/client.ts';

// Prisma 7 no longer opens its own connection — a driver adapter is mandatory.
export const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  // Event form rather than log: ['query'] so we can COUNT statements, not just
  // read them. Counting is what makes the N+1 exercise objective.
  log: [{ emit: 'event', level: 'query' }],
});

// ponytail: one module-global counter, so two overlapping requests would share
// it. Fine for one developer with one browser tab; make it AsyncLocalStorage if
// you ever want this under concurrent load.
let statementCount = 0;

prisma.$on('query', (event) => {
  statementCount += 1;
  // The number in the left column is the whole point. Watch it in phase 3.
  console.log(`  SQL#${String(statementCount).padStart(3)}  ${event.duration}ms  ${event.query}`);
});

export const sqlCounter = {
  reset: () => {
    statementCount = 0;
  },
  read: () => statementCount,
};
