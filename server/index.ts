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
import { resolvers } from './resolvers/index.ts';
import { lifecycleLoggingPlugin } from './plugins/logging.ts';
import { makeContext, type GraphQLContext } from './context.ts';

const typeDefs = readFileSync(new URL('./schema.graphql', import.meta.url), 'utf8');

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
const wsCleanup = useServer(
  {
    schema,
    // Note the explicit arrow. graphql-ws calls this as (ctx, msg, args), so
    // passing `makeContext` bare would feed its Context object into the
    // authorization parameter.
    //
    // A socket has no per-message headers — it authenticates ONCE, at connect,
    // via connectionParams. That is why an HTTP auth link cannot authenticate
    // a subscription however correctly it is written.
    context: (ctx) => makeContext(ctx.connectionParams?.authorization as string | undefined),
  },
  wsServer,
);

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

  // Apollo Server disables this by default, and the default is the right one
  // for production: a batch is an amplification vector, because one request
  // costing one rate-limit token can carry a hundred expensive operations.
  //
  // Enabled here because ../apollo-client-v3-tour uses BatchHttpLink, and
  // without it the server answers a batched array with
  // "Operation batching disabled." at HTTP 400. Which is itself the lesson:
  // client-side batching is not a client-side decision.
  allowBatchedHttpRequests: true,
});

await server.start();

app.use(
  '/graphql',
  cors(),
  express.json(),
  expressMiddleware(server, { context: async ({ req }) => makeContext(req.headers.authorization) }),
);

httpServer.listen(4000, () => {
  console.log('GraphQL  http://localhost:4000/graphql');
  console.log('Sockets  ws://localhost:4000/graphql');
});
