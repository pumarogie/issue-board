import { GraphQLError } from 'graphql';
import type { GraphQLContext } from '../index.ts';

// The failure is deterministic — always this one issue — so the exercise gives
// the same response every run and you can diff it.
const CURSED_ISSUE_ID = 'issue_2';

function scoreOrThrow(issue: { id: string; title: string }) {
  if (issue.id === CURSED_ISSUE_ID) {
    throw new GraphQLError('risk scoring service is unavailable', {
      extensions: { code: 'DOWNSTREAM_UNAVAILABLE', issueId: issue.id },
    });
  }
  return issue.title.length;
}

export const Issue = {
  createdAt: (parent: { createdAt: Date }) => parent.createdAt.toISOString(),

  // Two resolvers, identical bodies. The blast radius difference lives entirely
  // in the schema's `!`, not here — nullability is a contract decision and the
  // resolver cannot see it.
  riskScore: scoreOrThrow,
  riskScoreStrict: scoreOrThrow,

  // ── The N+1 ────────────────────────────────────────────────────────────────
  // Runs once per issue. Twelve issues, twelve queries, and Prisma will NOT
  // save you here: its internal dataloader batches findUnique and explicitly
  // does not batch findMany.
  comments: (parent: { id: string }, _args: unknown, { prisma }: GraphQLContext) =>
    prisma.comment.findMany({
      where: { issueId: parent.id },
      orderBy: { createdAt: 'asc' },
    }),

  // Also runs once per issue — but this one is findUnique, so Prisma quietly
  // collapses all twelve calls into a single `WHERE id IN (...)`. Same shape of
  // code, wildly different cost. Watch the log: this is the asymmetry that
  // makes "the ORM handles it" an unsafe thing to believe.
  author: (parent: { authorId: string }, _args: unknown, { prisma }: GraphQLContext) =>
    prisma.user.findUnique({ where: { id: parent.authorId } }),
};
