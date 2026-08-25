import type { GraphQLContext } from '../context.ts';

export const Comment = {
  createdAt: (parent: { createdAt: Date }) => parent.createdAt.toISOString(),

  // 36 calls, 1 query — and the loader's per-request cache means the four
  // distinct users are fetched once between them, not once per comment.
  author: (parent: { authorId: string }, _args: unknown, { loaders }: GraphQLContext) =>
    loaders.userById.load(parent.authorId),
};
