import { prisma } from './db.ts';
import { createLoaders, type Loaders } from './loaders.ts';

// This file exists so the resolvers do not have to import a type out of the
// bootstrap file. index.ts imports the resolvers; if the resolvers imported
// GraphQLContext back from index.ts, the two would depend on each other.
// TypeScript erases type-only imports so nothing would break at runtime, but a
// resolver reaching into a server-startup file for a type is backwards.
// Nothing here imports a resolver, so the graph terminates.

export type GraphQLContext = {
  prisma: typeof prisma;
  /**
   * Stand-in for authentication. Real apps read a token off the request here
   * and resolve it to a user — the point is that WHO is asking is per-request
   * state that belongs in context, never in a module-level variable.
   */
  currentUserId: string;
  /**
   * The raw bearer token, if the request carried one. Only Query.me reads it —
   * mutations still use currentUserId, so this server's own web app keeps
   * working without sending a header.
   */
  token?: string;
  /** Rebuilt for every request. See the note in loaders.ts. */
  loaders: Loaders;
};

/** "Bearer user_grace" -> "user_grace". Anything else -> undefined. */
function parseBearer(header?: string): string | undefined {
  const match = header?.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || undefined;
}

// Both transports build context the same way. Note what "per request" means on
// a WebSocket: once per SUBSCRIPTION, not once per pushed message. A loader
// created here lives as long as the subscription does, so a long-lived
// subscription would serve increasingly stale cached rows — which is why the
// issueMoved resolver re-reads from prisma directly instead of via a loader.
//
// createLoaders() must stay INSIDE this function. Hoisting it to module scope
// compiles, typechecks, passes the tests and boots — and then serves one user's
// cached rows to the next.
export function makeContext(authorizationHeader?: string): GraphQLContext {
  return {
    prisma,
    currentUserId: 'user_ada',
    token: parseBearer(authorizationHeader),
    loaders: createLoaders(prisma),
  };
}
