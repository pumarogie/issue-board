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

    const last = await prisma.issue.findFirst({
      where: { columnId: args.columnId },
      orderBy: { position: 'desc' },
      select: { position: true },
    });

    return prisma.issue.create({
      data: {
        title,
        columnId: args.columnId,
        authorId: currentUserId,
        position: (last?.position ?? -1) + 1,
      },
      // No include needed any more. Field resolvers fill author and comments
      // in whether the row came from a query or a mutation — which is the
      // second thing this refactor bought, after the over-fetching fix.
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
    // One transaction: open a gap at the destination, then drop the issue in.
    // Without the transaction a concurrent move could land two issues on the
    // same position.
    const moved = await prisma.$transaction(async (tx) => {
      const issue = await tx.issue.findUnique({ where: { id: args.id } });
      if (!issue) {
        throw new GraphQLError(`No issue with id ${args.id}`, {
          extensions: { code: 'NOT_FOUND' },
        });
      }

      await tx.issue.updateMany({
        where: { columnId: args.toColumnId, position: { gte: args.toPosition } },
        data: { position: { increment: 1 } },
      });

      return tx.issue.update({
        where: { id: args.id },
        data: { columnId: args.toColumnId, position: args.toPosition },
      });
    });
    // ponytail: leaves position gaps in the source column. Harmless because
    // everything reads with ORDER BY position — compact them only if the ints
    // ever need to mean something.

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
