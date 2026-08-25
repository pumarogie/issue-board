import type { GraphQLContext } from '../context.ts';
import { subscribe } from '../pubsub.ts';

export const Subscription = {
  issueMoved: {
    // `subscribe` returns an async iterator instead of a value. graphql-ws pulls
    // from it and pushes a `next` frame down the socket for each yield.
    subscribe: () => subscribe('issueMoved'),

    // Each yielded payload is fed through `resolve` to become the field value.
    // We publish only the id and re-read the row here, so subscribers get the
    // committed state rather than whatever the mutation happened to have in
    // memory. It also means the field resolvers and loaders below this point
    // work exactly as they do for a query.
    resolve: (payload: { id: string }, _args: unknown, { prisma }: GraphQLContext) =>
      prisma.issue.findUniqueOrThrow({ where: { id: payload.id } }),
  },
};
