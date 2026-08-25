import { useState } from 'react';
import { ApolloClient, HttpLink, InMemoryCache, gql } from '@apollo/client';
import { useApolloClient } from '@apollo/client/react';
import { HTTP_URI } from '../apolloClient.ts';

const ONE_ISSUE = gql`
  query OneIssue($id: ID!) {
    issue(id: $id) {
      id
      title
      position
    }
  }
`;

// Deliberately omits `id` on issues. Apollo keys entities by __typename + id;
// with no id there is nothing to key on, so these issues cannot be normalized.
const BOARD_WITHOUT_IDS = gql`
  query BoardWithoutIds {
    board {
      id
      name
      issues {
        title
      }
    }
  }
`;

export function CacheLab() {
  const client = useApolloClient();
  const [output, setOutput] = useState('');

  function entityKeys() {
    return Object.keys(client.cache.extract() as Record<string, unknown>);
  }

  function dump() {
    const snapshot = client.cache.extract() as Record<string, unknown>;
    const keys = Object.keys(snapshot);
    setOutput(
      [
        `${keys.length} cache entries. Note the shape of the keys:`,
        '',
        keys.join('\n'),
        '',
        '--- Column:col_todo ---',
        JSON.stringify(snapshot['Column:col_todo'], null, 2),
        '',
        '--- Issue:issue_5 ---',
        JSON.stringify(snapshot['Issue:issue_5'], null, 2),
        '',
        'Column.issues holds __ref pointers, not copies. One Issue entity, many',
        'referrers — which is why a mutation touching Issue:issue_5 updates every',
        'query showing it, with no refetch.',
      ].join('\n'),
    );
  }

  async function fetchSameEntityTwice() {
    const before = entityKeys().length;
    const result = await client.query({ query: ONE_ISSUE, variables: { id: 'issue_5' } });
    const after = entityKeys().length;
    setOutput(
      [
        `entities before the second query: ${before}`,
        `entities after:                   ${after}`,
        '',
        'The board query already cached Issue:issue_5. Asking for the same issue',
        'through a completely different query does not duplicate it — the new',
        'ROOT_QUERY field just points at the entity that was already there.',
        '',
        JSON.stringify(result.data, null, 2),
      ].join('\n'),
    );
  }

  async function breakNormalization() {
    // Its own cache, so wrecking it cannot wreck the live board. Same server,
    // same link, isolated store.
    const sandbox = new ApolloClient({
      link: new HttpLink({ uri: HTTP_URI }),
      cache: new InMemoryCache(),
    });

    await sandbox.query({ query: BOARD_WITHOUT_IDS });
    const snapshot = sandbox.cache.extract() as Record<string, unknown>;
    const keys = Object.keys(snapshot);

    setOutput(
      [
        `${keys.length} cache entries. The healthy cache above has 56:`,
        '',
        keys.join('\n'),
        '',
        '--- Column:col_todo ---',
        JSON.stringify(snapshot['Column:col_todo'], null, 2),
        '',
        'No Issue: entries at all. With no id there is no key, so the issues are',
        'stored INLINE inside the column instead of as references. Consequences:',
        '  · a mutation returning an Issue cannot find them to update',
        '  · two queries returning the same issue now hold two divergent copies',
        '  · cache.modify on Issue is a no-op',
        '',
        'This is why every GraphQL client convention says "always select id".',
      ].join('\n'),
    );
  }

  return (
    <section className="lab">
      <h2>Cache lab</h2>
      <p className="muted">
        InMemoryCache is not a response cache. It is a normalized entity store keyed by{' '}
        <code>__typename:id</code>.
      </p>
      <div className="lab-buttons">
        <button onClick={dump}>dump normalized cache</button>
        <button onClick={fetchSameEntityTwice}>fetch issue_5 via a different query</button>
        <button onClick={breakNormalization}>break normalization (omit id)</button>
      </div>
      {output && <pre className="lab-out">{output}</pre>}
    </section>
  );
}
