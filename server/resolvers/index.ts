import { Query } from './query.ts';

// GraphQL has no Date type built in, so a JS Date would be serialised by
// String(value) into "Tue Aug 25 2026 18:28:50 GMT+0000 (...)". Coerce it
// ourselves and the client gets something it can actually parse.
const isoCreatedAt = { createdAt: (parent: { createdAt: Date }) => parent.createdAt.toISOString() };

export const resolvers = {
  Query,
  Issue: { ...isoCreatedAt },
  Comment: { ...isoCreatedAt },
};
