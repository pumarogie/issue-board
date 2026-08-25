import { GraphQLError } from 'graphql';
import type { GraphQLContext } from '../context.ts';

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

  // ── Was the N+1 ────────────────────────────────────────────────────────────
  // Still one resolver call per issue — execution is unchanged. The loader
  // collects the twelve ids inside one tick and issues a single
  // WHERE issue_id IN (...). Compare against git: the previous commit ran
  // prisma.comment.findMany per parent, which Prisma does not batch.
  comments: (parent: { id: string }, _args: unknown, { loaders }: GraphQLContext) =>
    loaders.commentsByIssue.load(parent.id),

  // Prisma's own batcher had already folded these into a handful of queries.
  // Going through the loader folds them into one, shared with Comment.author —
  // "the ORM batches for you" and "you control the batching" are different
  // guarantees, and only the second one composes across resolvers.
  author: (parent: { authorId: string }, _args: unknown, { loaders }: GraphQLContext) =>
    loaders.userById.load(parent.authorId),

  column: (parent: { columnId: string }, _args: unknown, { loaders }: GraphQLContext) =>
    loaders.columnById.load(parent.columnId),
};
