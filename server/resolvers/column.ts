import type { GraphQLContext } from '../context.ts';

export const Column = {
  // Still runs once per column — GraphQL execution does not change. What
  // changed is that three calls now queue into one query instead of three.
  issues: (parent: { id: string }, _args: unknown, { loaders }: GraphQLContext) =>
    loaders.issuesByColumn.load(parent.id),
};
