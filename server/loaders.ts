import DataLoader from 'dataloader';
// Prisma 7 suffixes the row types with "Model" — `Issue`, not coincidentally,
// is also our GraphQL type name, so the suffix is doing real work.
import type { CommentModel, IssueModel } from '../prisma/generated/prisma/models.ts';
import type { prisma as PrismaClientType } from './db.ts';

/**
 * DataLoader's contract, and the two ways people get it wrong:
 *
 *   1. The batch function MUST return an array the same length as `keys`, in
 *      the SAME ORDER. SQL gives you rows in whatever order it likes, so every
 *      loader below regroups before returning. Skip the regroup and you will
 *      silently hand issue A's comments to issue B.
 *
 *   2. A loader also caches by key for its own lifetime. That makes the
 *      lifetime a correctness decision, not a tuning knob — which is why
 *      createLoaders() is called per request in the context factory and never
 *      at module scope. Module scope would serve one user's rows to the next.
 */
export function createLoaders(prisma: typeof PrismaClientType) {
  return {
    // 3 calls (one per column) -> 1 query
    issuesByColumn: new DataLoader<string, IssueModel[]>(async (columnIds) => {
      const rows = await prisma.issue.findMany({
        where: { columnId: { in: [...columnIds] } },
        orderBy: [{ position: 'asc' }, { id: 'asc' }],
      });
      return groupBy(rows, (row) => row.columnId, columnIds);
    }),

    // 12 calls (one per issue) -> 1 query. This is the one that was the N+1:
    // findMany is not batched by Prisma, so nothing collapsed it for us.
    commentsByIssue: new DataLoader<string, CommentModel[]>(async (issueIds) => {
      const rows = await prisma.comment.findMany({
        where: { issueId: { in: [...issueIds] } },
        orderBy: { createdAt: 'asc' },
      });
      return groupBy(rows, (row) => row.issueId, issueIds);
    }),

    // Only reached through Issue.column, which the board query never selects
    // and the issueMoved subscription does.
    columnById: byId((ids) => prisma.column.findMany({ where: { id: { in: ids } } })),

    // 48 calls (12 issue authors + 36 comment authors) -> 1 query.
    // Prisma's own batcher already got this down to 15 by itself; taking
    // control gets it to 1, because DataLoader batches across the whole tick
    // tree rather than per findUnique burst.
    userById: byId((ids) => prisma.user.findMany({ where: { id: { in: ids } } })),
  };
}

/**
 * columnById and userById are the same loader twice: fetch rows by primary key,
 * answer in key order, null for the misses. Only the table differs.
 *
 * Unlike groupBy below, no regrouping is needed — a primary key matches at most
 * one row, so the answer is a lookup rather than a bucket.
 */
function byId<T extends { id: string }>(find: (ids: string[]) => Promise<T[]>) {
  return new DataLoader<string, T | null>(async (ids) => {
    // DataLoader hands over a readonly array; Prisma's `in` wants a mutable one.
    const rows = await find([...ids]);
    const rowsById = new Map(rows.map((row) => [row.id, row]));
    return ids.map((id) => rowsById.get(id) ?? null);
  });
}

/** Rows in SQL order -> one bucket per key, in key order. Exported for the test. */
export function groupBy<T>(
  rows: readonly T[],
  keyOf: (row: T) => string,
  keys: readonly string[],
): T[][] {
  const buckets = new Map<string, T[]>();
  for (const row of rows) {
    const key = keyOf(row);
    const bucket = buckets.get(key);
    if (bucket) bucket.push(row);
    else buckets.set(key, [row]);
  }
  // Missing key -> empty array, never undefined. A [Issue!]! field would
  // explode on undefined.
  return keys.map((key) => buckets.get(key) ?? []);
}

export type Loaders = ReturnType<typeof createLoaders>;
