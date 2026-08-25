import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import express from 'express';
import cors from 'cors';
import { WebSocketServer } from 'ws';
import { useServer } from 'graphql-ws/use/ws';
import { makeExecutableSchema } from '@graphql-tools/schema';
import { ApolloServer } from '@apollo/server';
import { ApolloServerPluginDrainHttpServer } from '@apollo/server/plugin/drainHttpServer';
import { expressMiddleware } from '@as-integrations/express5';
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

// Both transports build context the same way. Note what "per request" means on
// a WebSocket: once per SUBSCRIPTION, not once per pushed message. A loader
// created here lives as long as the subscription does, so a long-lived
// subscription would serve increasingly stale cached rows — which is why the
// issueMoved resolver re-reads from prisma directly instead of via a loader.
function makeContext(): GraphQLContext {
  return { prisma, currentUserId: 'user_ada', loaders: createLoaders(prisma) };
}

// startStandaloneServer took typeDefs + resolvers and built this internally.
// graphql-ws needs the schema object itself, so we build it up front and hand
// the same instance to both transports — one schema, two ways in.
const schema = makeExecutableSchema({ typeDefs, resolvers });

const app = express();
const httpServer = createServer(app);

// ── WebSocket transport: subscriptions ──────────────────────────────────────
// Same path as the HTTP endpoint, on purpose. A WebSocket handshake is an HTTP
// GET carrying `Upgrade: websocket`, and node:http routes those through the
// server's 'upgrade' event — which Express never sees. So the two transports
// share /graphql without colliding.
//
// It is also a hard requirement for tooling: GraphQL Network Inspector only
// picks up graphql-ws traffic on an endpoint ending in /graphql.
const wsServer = new WebSocketServer({ server: httpServer, path: '/graphql' });
const wsCleanup = useServer({ schema, context: makeContext }, wsServer);

// ── HTTP transport: queries and mutations ───────────────────────────────────
const server = new ApolloServer<GraphQLContext>({
  schema,
  plugins: [
    lifecycleLoggingPlugin,
    // Without this, a Ctrl-C leaves in-flight HTTP requests and open sockets
    // hanging. The nested plugin disposes the WebSocket server on shutdown.
    ApolloServerPluginDrainHttpServer({ httpServer }),
    {
      async serverWillStart() {
        return {
          async drainServer() {
            await wsCleanup.dispose();
          },
        };
      },
    },
  ],
  // Off by default in production; on here so a thrown resolver error shows you
  // the server stack in the response `extensions`. Phase 2 leans on this.
  includeStacktraceInErrorResponses: true,
});

await server.start();

app.use(
  '/graphql',
  cors(),
  express.json(),
  expressMiddleware(server, { context: async () => makeContext() }),
);

httpServer.listen(4000, () => {
  console.log('GraphQL  http://localhost:4000/graphql');
  console.log('Sockets  ws://localhost:4000/graphql');
});
