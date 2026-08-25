// Deterministic seed. No randomness anywhere — the phase 3 exercise counts SQL
// statements and compares before/after, so the row counts must be identical
// every time you reset the database.
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client.ts';

process.loadEnvFile('.env');

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const USERS = [
  { id: 'user_ada', name: 'Ada', color: '#7c5cff' },
  { id: 'user_grace', name: 'Grace', color: '#0ea5a4' },
  { id: 'user_linus', name: 'Linus', color: '#f59e0b' },
  { id: 'user_barbara', name: 'Barbara', color: '#ef4444' },
];

const COLUMNS = [
  { id: 'col_todo', name: 'Todo', position: 0 },
  { id: 'col_doing', name: 'In Progress', position: 1 },
  { id: 'col_done', name: 'Done', position: 2 },
];

const ISSUES = [
  ['col_todo', 'Board renders blank on first load', 'user_ada'],
  ['col_todo', 'Dragging a card past the last column throws', 'user_grace'],
  ['col_todo', 'Comment timestamps show in UTC', 'user_linus'],
  ['col_todo', 'Add keyboard shortcuts for moving cards', 'user_barbara'],
  ['col_todo', 'Long issue titles overflow the card', 'user_ada'],
  ['col_doing', 'Board query fires 60+ SQL statements', 'user_grace'],
  ['col_doing', 'Optimistic move flickers before settling', 'user_linus'],
  ['col_doing', 'Error responses return HTTP 200', 'user_ada'],
  ['col_doing', 'Cache misses after createIssue', 'user_barbara'],
  ['col_done', 'Set up Postgres in Docker', 'user_grace'],
  ['col_done', 'Write the initial GraphQL schema', 'user_ada'],
  ['col_done', 'Seed the database deterministically', 'user_linus'],
] as const;

// 3 comments per issue, authors rotating through the user list.
const COMMENT_BODIES = [
  'Reproduced on my machine. Attaching the query log.',
  'This is the nested resolver firing once per parent row.',
  'Fixed on the branch — needs a second pair of eyes.',
];

async function main() {
  // Order matters: children first, because the FKs point upward.
  await prisma.comment.deleteMany();
  await prisma.issue.deleteMany();
  await prisma.column.deleteMany();
  await prisma.user.deleteMany();

  await prisma.user.createMany({ data: [...USERS] });
  await prisma.column.createMany({ data: [...COLUMNS] });

  const positionByColumn = new Map<string, number>();

  for (const [index, [columnId, title, authorId]] of ISSUES.entries()) {
    const position = positionByColumn.get(columnId) ?? 0;
    positionByColumn.set(columnId, position + 1);

    await prisma.issue.create({
      data: {
        id: `issue_${index + 1}`,
        title,
        description: null,
        position,
        columnId,
        authorId,
        comments: {
          create: COMMENT_BODIES.map((body, commentIndex) => ({
            id: `comment_${index + 1}_${commentIndex + 1}`,
            body,
            authorId: USERS[(index + commentIndex) % USERS.length].id,
          })),
        },
      },
    });
  }

  const counts = {
    users: await prisma.user.count(),
    columns: await prisma.column.count(),
    issues: await prisma.issue.count(),
    comments: await prisma.comment.count(),
  };
  console.log('seeded', counts);
}

await main();
await prisma.$disconnect();
