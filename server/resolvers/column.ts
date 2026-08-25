import type { GraphQLContext } from '../index.ts';

export const Column = {
  // Runs once per column. Three columns, three queries.
  issues: (parent: { id: string }, _args: unknown, { prisma }: GraphQLContext) =>
    prisma.issue.findMany({
      where: { columnId: parent.id },
      orderBy: { position: 'asc' },
    }),
};
