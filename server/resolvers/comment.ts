import type { GraphQLContext } from '../index.ts';

export const Comment = {
  createdAt: (parent: { createdAt: Date }) => parent.createdAt.toISOString(),

  // Runs once per comment — thirty-six times. findUnique again, so Prisma
  // batches, but only within a tick: each issue's comments arrive at a
  // different moment, so you get one batched query per issue rather than one
  // for all thirty-six.
  author: (parent: { authorId: string }, _args: unknown, { prisma }: GraphQLContext) =>
    prisma.user.findUnique({ where: { id: parent.authorId } }),
};
