import { GraphQLError } from 'graphql';
import type { GraphQLContext } from '../context.ts';
import { publish } from '../pubsub.ts';

export const Mutation = {
  async createIssue(
    _parent: unknown,
    args: { columnId: string; title: string },
    { prisma, currentUserId }: GraphQLContext,
  ) {
    const title = args.title.trim();

    // Validation belongs at the trust boundary, and a resolver IS a trust
    // boundary. Note this is a GraphQLError with an extensions.code, not a
    // thrown string — the code is what a client can branch on. Message text is
    // for humans and will change; codes are the contract.
    if (title === '') {
      throw new GraphQLError('Issue title cannot be empty', {
        extensions: { code: 'BAD_USER_INPUT', argument: 'title' },
      });
    }

    return prisma.$transaction(async (tx) => {
      // Serialize appends with moves into this column.
      await tx.$queryRaw`SELECT id FROM columns WHERE id = ${args.columnId} FOR UPDATE`;
      const last = await tx.issue.findFirst({
        where: { columnId: args.columnId },
        orderBy: { position: 'desc' },
        select: { position: true },
      });
      return tx.issue.create({
        data: {
          title,
          columnId: args.columnId,
          authorId: currentUserId,
          position: (last?.position ?? -1) + 1,
        },
      });
    });
  },

  async moveIssue(
    _parent: unknown,
    args: { id: string; toColumnId: string; toPosition: number },
    { prisma }: GraphQLContext,
  ) {
    if (args.toPosition < 0) {
      throw new GraphQLError('Position must be non-negative', {
        extensions: { code: 'BAD_USER_INPUT' },
      });
    }
    const moved = await prisma.$transaction(async (tx) => {
      // This demo has one board. Lock its columns in a stable order before
      // reading positions so simultaneous moves cannot reorder stale rows.
      await tx.$queryRaw`SELECT id FROM columns ORDER BY id FOR UPDATE`;
      const issue = await tx.issue.findUnique({ where: { id: args.id } });
      if (!issue) {
        throw new GraphQLError(`No issue with id ${args.id}`, {
          extensions: { code: 'NOT_FOUND' },
        });
      }

      // The client sends a visible array index. Rank the other cards first,
      // including boards that already have gaps or duplicate positions.
      const size = await tx.issue.count({
        where: { columnId: args.toColumnId, id: { not: args.id } },
      });
      const position = Math.min(size, args.toPosition);
      await tx.$executeRaw`
        WITH ranked AS (
          SELECT id, column_id,
            (row_number() OVER (PARTITION BY column_id ORDER BY position, id) - 1)::int AS idx
          FROM issues
          WHERE column_id IN (${issue.columnId}, ${args.toColumnId}) AND id <> ${args.id}
        ), desired AS (
          SELECT id, CASE WHEN column_id = ${args.toColumnId} AND idx >= ${position}
            THEN idx + 1 ELSE idx END AS pos
          FROM ranked
        )
        UPDATE issues SET position = desired.pos FROM desired
        WHERE issues.id = desired.id AND issues.position <> desired.pos
      `;
      return tx.issue.update({
        where: { id: args.id },
        data: { columnId: args.toColumnId, position },
      });
    });

    // AFTER the transaction commits, never inside it. Publishing from inside
    // would broadcast a state that a rollback could still erase, and every
    // subscriber would be looking at a row that does not exist.
    publish('issueMoved', { id: moved.id });
    return moved;
  },

  async addComment(
    _parent: unknown,
    args: { issueId: string; body: string },
    { prisma, currentUserId }: GraphQLContext,
  ) {
    const body = args.body.trim();
    if (body === '') {
      throw new GraphQLError('Comment body cannot be empty', {
        extensions: { code: 'BAD_USER_INPUT', argument: 'body' },
      });
    }

    return prisma.comment.create({
      data: { body, issueId: args.issueId, authorId: currentUserId },
    });
  },
};
