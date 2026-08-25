import type { GraphQLContext } from '../context.ts';
import { createdAt } from './createdAt.ts';

export const Comment = {
  createdAt,

  // 36 calls, 1 query — and the loader's per-request cache means the four
  // distinct users are fetched once between them, not once per comment.
  author: (parent: { authorId: string }, _args: unknown, { loaders }: GraphQLContext) =>
    loaders.userById.load(parent.authorId),
};
