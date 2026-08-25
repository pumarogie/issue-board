import { useQuery } from '@apollo/client/react';
import { BOARD_QUERY, type BoardData } from './graphql/board.ts';
import { BoardColumn } from './BoardColumn.tsx';
import { CacheLab } from './CacheLab.tsx';
import { ErrorLab } from './ErrorLab.tsx';

export function App() {
  const { data, loading, error } = useQuery<BoardData>(BOARD_QUERY);

  if (loading) return <p className="state">Loading board…</p>;
  // Apollo Client 4 deleted the ApolloError class — `error` is a single unified
  // value now. Discriminate kinds with CombinedGraphQLErrors.is(error).
  if (error) return <p className="state error">{error.message}</p>;

  return (
    <main>
      <header className="topbar">
        <h1>Issue Board</h1>
        <p className="muted">
          Drag a card between columns. One POST goes out; the card moves before it lands.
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
