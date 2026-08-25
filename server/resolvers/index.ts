import { Query } from './query.ts';
import { Mutation } from './mutation.ts';
import { Issue } from './issue.ts';

export const resolvers = {
  Query,
  Mutation,
  Issue,
  // GraphQL has no Date type built in, so a JS Date would be serialised by
  // String(value) into "Tue Aug 25 2026 18:28:50 GMT+0000 (...)". Coerce it
  // ourselves and the client gets something it can actually parse.
  Comment: { createdAt: (parent: { createdAt: Date }) => parent.createdAt.toISOString() },
};
