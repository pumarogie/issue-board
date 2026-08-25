import { useQuery } from '@apollo/client/react';
import { BOARD_QUERY, type BoardData } from './graphql/board.ts';
import { BoardColumn } from './components/BoardColumn.tsx';
// Teaching panels, not app features — grouped under labs/ so the difference is
// visible in the file tree rather than only in the reader's head.
import { CacheLab } from './labs/CacheLab.tsx';
import { ErrorLab } from './labs/ErrorLab.tsx';
import { useIssueMovedSync } from './useIssueMovedSync.ts';

export function App() {
  const { data, loading, error } = useQuery<BoardData>(BOARD_QUERY);
  useIssueMovedSync();

  if (loading) return <p className="state">Loading board…</p>;
  // Apollo Client 4 deleted the ApolloError class — `error` is a single unified
  // value now. Discriminate kinds with CombinedGraphQLErrors.is(error).
  if (error) return <p className="state error">{error.message}</p>;

  return (
    <main>
      <header className="topbar">
        <h1>Issue Board</h1>
        <p className="muted">
          Drag a card between columns. Open a second tab — it moves there too, over a WebSocket.
        </p>
      </header>
      <div className="board">
        {data?.board.map((column) => (
          <BoardColumn key={column.id} column={column} />
        ))}
      </div>
      <CacheLab />
      <ErrorLab />
    </main>
  );
}
