import { GraphQLError } from 'graphql';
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

  /**
   * Cursor pagination, Relay connection shape.
   *
   * Three details carry the whole thing:
   *
   * 1. The sort must be a TOTAL order or cursors are unstable. `position` is
   *    only unique within a column; `id` alone sorts issue_10 before issue_2.
   *    createdAt + id together are unique and stable.
   *
   * 2. `take: first + 1` fetches one row more than asked. If it comes back, a
   *    next page exists — then throw it away. The common wrong answer is a
   *    second count() query, which is a second round trip to learn one bit.
   *
   * 3. Prisma's `cursor` needs a unique field and INCLUDES the cursor row, so
   *    `skip: 1` steps past it.
   */
  async issues(
    _parent: unknown,
    args: { columnId?: string | null; first: number; after?: string | null },
    { prisma }: GraphQLContext,
  ) {
    if (args.first < 0 || args.first > 100) {
      throw new GraphQLError('first must be between 0 and 100', {
        extensions: { code: 'BAD_USER_INPUT' },
      });
    }
    const where = args.columnId ? { columnId: args.columnId } : {};

    const rows = await prisma.issue.findMany({
      where,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: args.first + 1,
      ...(args.after ? { cursor: { id: args.after }, skip: 1 } : {}),
    });

    const hasNextPage = rows.length > args.first;
    const page = hasNextPage ? rows.slice(0, args.first) : rows;

    return {
      edges: page.map((node) => ({ cursor: node.id, node })),
      pageInfo: {
        startCursor: page.at(0)?.id ?? null,
        endCursor: page.at(-1)?.id ?? null,
        hasNextPage,
        // Forward-only, so this is just "did you pass a cursor".
        hasPreviousPage: Boolean(args.after),
      },
      totalCount: await prisma.issue.count({ where }),
    };
  },

  /**
   * Deliberately the smallest thing that makes an auth link observable: the
   * seeded user ids ARE the tokens. `Authorization: Bearer user_grace` resolves
   * to Grace. No crypto, no sessions table — this is a lookup wearing a bearer
   * token's clothes, and pretending otherwise would teach the wrong lesson.
   *
   * Note the failure is HTTP 200 with an errors[] payload, which is the GraphQL
   * default. That puts it in onError's `graphQLErrors` branch with
   * `networkError` undefined. Add `extensions.http = { status: 401 }` below and
   * the identical failure moves to the other branch — a one-line experiment.
   */
  async me(_parent: unknown, _args: unknown, { prisma, token }: GraphQLContext) {
    if (!token) {
      throw new GraphQLError('No Authorization header', {
        extensions: { code: 'UNAUTHENTICATED' },
      });
    }

    const user = await prisma.user.findUnique({ where: { id: token } });
    if (!user) {
      throw new GraphQLError(`Unknown token`, {
        extensions: { code: 'UNAUTHENTICATED' },
      });
    }
    return user;
  },
};
