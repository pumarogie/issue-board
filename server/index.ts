import { readFileSync } from 'node:fs';
import { ApolloServer } from '@apollo/server';
import { startStandaloneServer } from '@apollo/server/standalone';
import { prisma } from './db.ts';
import { resolvers } from './resolvers/index.ts';
import { lifecycleLoggingPlugin } from './plugins/logging.ts';
import { createLoaders, type Loaders } from './loaders.ts';

const typeDefs = readFileSync(new URL('./schema.graphql', import.meta.url), 'utf8');

export type GraphQLContext = {
  prisma: typeof prisma;
  /**
   * Stand-in for authentication. Real apps read a token off the request here
   * and resolve it to a user — the point is that WHO is asking is per-request
   * state that belongs in context, never in a module-level variable.
   */
  currentUserId: string;
  /** Rebuilt for every request. See the note in loaders.ts. */
  loaders: Loaders;
};

const server = new ApolloServer({
  typeDefs,
  resolvers,
  plugins: [lifecycleLoggingPlugin],
  // Off by default in production; on here so a thrown resolver error shows you
  // the server stack in the response `extensions`. Phase 2 leans on this.
  includeStacktraceInErrorResponses: true,
});

// startStandaloneServer is the least-ceremony entry point and it is enough for
// queries and mutations. It cannot do subscriptions — phase 5 replaces this
// file with an Express + ws setup for exactly that reason.
const { url } = await startStandaloneServer(server, {
  listen: { port: 4000 },
  // The context factory runs ONCE PER REQUEST. That per-request boundary is not
  // a detail — phase 3 puts DataLoaders here, and putting them at module scope
  // instead would leak one user's rows into another user's response.
  context: async (): Promise<GraphQLContext> => ({
    prisma,
    currentUserId: 'user_ada',
    // Fresh loaders per request. Hoisting this line to module scope would make
    // the board faster and the app wrong.
    loaders: createLoaders(prisma),
  }),
});

console.log(`GraphQL ready at ${url}`);
