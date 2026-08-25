import { useApolloClient, useSubscription } from '@apollo/client/react';
import { BOARD_QUERY, type BoardData } from './graphql/board.ts';
import { ISSUE_MOVED, type IssueMovedData } from './graphql/subscriptions.ts';
import { applyIssueMove } from './applyIssueMove.ts';

/**
 * Keeps this tab's board in step with moves made anywhere else.
 *
 * The cache surgery is shared with the mutation path — both go through
 * applyIssueMove, so there is one client-side implementation of the move rather
 * than two. It is still a copy of what the server does, and can still drift;
 * see that file's header.
 *
 * The event says where the issue LANDED and never where it came from, so this
 * caller hands over every column and lets the removal pass sweep.
 */
export function useIssueMovedSync() {
  const client = useApolloClient();

  useSubscription<IssueMovedData>(ISSUE_MOVED, {
    onData({ data }) {
      const moved = data.data?.issueMoved;
      if (!moved) return;

      // The board may not be in the cache yet if an event lands during the
      // first load. Nothing to patch in that case — the query will arrive with
      // the new state anyway.
      const board = client.cache.readQuery<BoardData>({ query: BOARD_QUERY });
      if (!board) return;

      applyIssueMove(client.cache, {
        issueId: moved.id,
        toColumnId: moved.column.id,
        fromColumnIds: board.board.map((column) => column.id),
      });
    },
  });
}
