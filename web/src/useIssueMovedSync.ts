import { useApolloClient, useSubscription } from '@apollo/client/react';
import { BOARD_QUERY, type BoardData } from './graphql/board.ts';
import { ISSUE_MOVED, type IssueMovedData } from './graphql/subscriptions.ts';

/**
 * Keeps this tab's board in step with moves made anywhere else.
 *
 * The cache surgery is the same two cache.modify calls the mutation does in
 * BoardColumn.tsx — a third place that now encodes "what moving an issue
 * means". That duplication is the honest cost of client-side cache writes, and
 * it is why the alternative (refetch on every event) stays tempting.
 */
export function useIssueMovedSync() {
  const client = useApolloClient();

  useSubscription<IssueMovedData>(ISSUE_MOVED, {
    onData({ data }) {
      const moved = data.data?.issueMoved;
      if (!moved) return;

      const cache = client.cache;
      // The board may not be in the cache yet if an event lands during the
      // first load. Nothing to patch in that case — the query will arrive with
      // the new state anyway.
      const board = cache.readQuery<BoardData>({ query: BOARD_QUERY });
      if (!board) return;

      const targetRef = cache.identify({ __typename: 'Column', id: moved.column.id });

      for (const column of board.board) {
        const columnRef = cache.identify({ __typename: 'Column', id: column.id });
        if (columnRef === targetRef) continue;

        cache.modify({
          id: columnRef,
          fields: {
            issues: (existing: readonly { __ref: string }[] = [], { readField }) =>
              existing.filter((ref) => readField('id', ref) !== moved.id),
          },
        });
      }

      cache.modify({
        id: targetRef,
        fields: {
          issues: (existing: readonly { __ref: string }[] = [], { toReference }) => {
            const ref = toReference({ __typename: 'Issue', id: moved.id });
            if (!ref) return existing;
            // The tab that made the move receives its own event, so this runs a
            // second time on data it already applied. Idempotent or bust.
            return existing.some((e) => e.__ref === ref.__ref) ? existing : [...existing, ref];
          },
        },
      });
    },
  });
}
