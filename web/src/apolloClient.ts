import { ApolloClient, HttpLink, InMemoryCache } from '@apollo/client';

export const client = new ApolloClient({
  // Apollo Client 4 removed the `uri` shorthand — the link chain is explicit now.
  // Everything the client sends goes through this one URL, which is why the
  // Network tab cannot tell your operations apart without opening the payload.
  link: new HttpLink({ uri: 'http://localhost:4000/' }),

  // Not a response cache. A normalized store keyed by __typename:id — phase 4.
  cache: new InMemoryCache(),

  // v4 renamed this from `connectToDevTools`. It is already on when
  // NODE_ENV !== 'production'; stated here so it is visible rather than magic.
  devtools: { enabled: true },
});
