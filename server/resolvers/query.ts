import { prisma } from '../db.ts';

// PHASE 1 SHAPE: the root resolver fetches the entire tree in one nested
// `include`. One SQL round trip, fast, and quietly wrong in two ways:
//
//   1. It over-fetches. A client asking only for column names still pays for
//      every issue, comment, and author.
//   2. The root resolver has to know the shape of the whole graph. Add a field
//      three levels down and you edit this function.
//
// Phase 3 deletes these includes and moves each relation to its own field
// resolver. That fixes both problems and introduces a much worse one.
export const Query = {
  board: () =>
    prisma.column.findMany({
      orderBy: { position: 'asc' },
      include: {
        issues: {
          orderBy: { position: 'asc' },
          include: {
            author: true,
            comments: { orderBy: { createdAt: 'asc' }, include: { author: true } },
          },
        },
      },
    }),

  issue: (_parent: unknown, args: { id: string }) =>
    prisma.issue.findUnique({
      where: { id: args.id },
      include: {
        author: true,
        comments: { orderBy: { createdAt: 'asc' }, include: { author: true } },
      },
    }),
};
