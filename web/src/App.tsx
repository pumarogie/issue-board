import { useQuery } from '@apollo/client/react';
import { BOARD_QUERY, type BoardData, type Issue } from './graphql/board.ts';
import { NewIssueForm } from './NewIssueForm.tsx';
import { ErrorLab } from './ErrorLab.tsx';

function IssueCard({ issue }: { issue: Issue }) {
  return (
    <article className="card">
      <p className="card-title">{issue.title}</p>
      <footer className="card-foot">
        <span className="avatar" style={{ background: issue.author.color }}>
          {issue.author.name[0]}
        </span>
        <span className="muted">{issue.author.name}</span>
        <span className="muted count">{issue.comments.length} comments</span>
      </footer>
    </article>
  );
}

export function App() {
  const { data, loading, error } = useQuery<BoardData>(BOARD_QUERY);

  if (loading) return <p className="state">Loading board…</p>;
  // Apollo Client 4 deleted the ApolloError class — `error` is a single unified
  // value now. Phase 2 shows how to tell a network failure from a GraphQL one.
  if (error) return <p className="state error">{error.message}</p>;

  return (
    <main>
      <header className="topbar">
        <h1>Issue Board</h1>
        <p className="muted">One POST to /graphql built this entire page. Open DevTools → Network.</p>
      </header>
      <div className="board">
        {data?.board.map((column) => (
          <section key={column.id} className="column">
            <h2>
              {column.name} <span className="muted count">{column.issues.length}</span>
            </h2>
            {column.issues.map((issue) => (
              <IssueCard key={issue.id} issue={issue} />
            ))}
            <NewIssueForm columnId={column.id} />
          </section>
        ))}
      </div>
      <ErrorLab />
    </main>
  );
}
