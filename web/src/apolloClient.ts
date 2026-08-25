import { ApolloClient, HttpLink, InMemoryCache, split } from '@apollo/client';
import { GraphQLWsLink } from '@apollo/client/link/subscriptions';
import { getMainDefinition } from '@apollo/client/utilities';
import { createClient } from 'graphql-ws';

export const HTTP_URI = 'http://localhost:4000/graphql';
// Same path as HTTP. The upgrade handshake is routed by node:http before
// Express is involved, so they do not collide — and GraphQL Network Inspector
// only recognises graphql-ws traffic on a /graphql endpoint.
const WS_URI = 'ws://localhost:4000/graphql';

// Two transports behind one schema. `split` inspects the parsed document and
// routes: subscriptions down the socket, everything else over POST.
//
// This is the whole reason phase 5 had to move the server off
// startStandaloneServer — a subscription is not a slow query, it is a different
// connection with a different lifetime.
const httpLink = new HttpLink({ uri: HTTP_URI });

const wsLink = new GraphQLWsLink(
  createClient({
    url: WS_URI,
    // Reconnection is the client's problem, not the protocol's. graphql-ws
    // retries with backoff by default; a dropped socket silently loses every
    // event that happened while it was down, and nothing replays them.
    retryAttempts: 5,
  }),
);

export const client = new ApolloClient({
  link: split(
    ({ query }) => {
      const definition = getMainDefinition(query);
      return definition.kind === 'OperationDefinition' && definition.operation === 'subscription';
    },
    wsLink,
    httpLink,
  ),

  // Not a response cache. A normalized entity store keyed by __typename:id.
  cache: new InMemoryCache(),

  // v4 renamed this from `connectToDevTools`. It is already on when
  // NODE_ENV !== 'production'; stated here so it is visible rather than magic.
  devtools: { enabled: true },
});
