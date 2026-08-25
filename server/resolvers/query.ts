import type { GraphQLContext } from '../context.ts';

// PHASE 3 SHAPE: the root resolver fetches columns and nothing else. Every
// relation below it is now somebody else's job — see column.ts, issue.ts,
// comment.ts.
//
// This is the structure GraphQL wants you to write, and it is genuinely better
// on every axis except one:
//
//   + no over-fetching. `board { name }` costs exactly one query now
//   + the root no longer knows how deep the graph goes; include.ts is gone
//   + every resolver is small enough to hold in your head
//   - it is catastrophically slower, and nothing in the browser will tell you
export const Query = {
  board: (_parent: unknown, _args: unknown, { prisma }: GraphQLContext) =>
    prisma.column.findMany({ orderBy: { position: 'asc' } }),

  issue: (_parent: unknown, args: { id: string }, { prisma }: GraphQLContext) =>
    prisma.issue.findUnique({ where: { id: args.id } }),
};
