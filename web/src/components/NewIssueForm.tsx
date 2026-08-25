import { useState } from 'react';
import { useMutation } from '@apollo/client/react';
import { BOARD_QUERY } from '../graphql/board.ts';
import { CREATE_ISSUE, type CreateIssueData } from '../graphql/mutations.ts';

export function NewIssueForm({ columnId }: { columnId: string }) {
  const [title, setTitle] = useState('');
  const [createIssue, { loading, error }] = useMutation<CreateIssueData>(CREATE_ISSUE, {
    // The correct-and-slow option: throw the board query away and ask again.
    // Costs a second round trip, but it cannot drift from the server. Phase 4
    // replaces this with a cache write and shows you what you give up.
    refetchQueries: [{ query: BOARD_QUERY }],
  });

  return (
    <form
      className="new-issue"
      onSubmit={(event) => {
        event.preventDefault();
        createIssue({ variables: { columnId, title } })
          .then(() => setTitle(''))
          // A rejected mutation is a normal outcome, not a crash. Swallow it
          // here — `error` below renders it.
          .catch(() => {});
      }}
    >
      <input
        value={title}
        placeholder="New issue…"
        onChange={(event) => setTitle(event.target.value)}
        disabled={loading}
      />
      {/* Submitting blank is worth trying: the server answers BAD_USER_INPUT
          with HTTP 200, and this is where you see it. */}
      {error && <p className="field-error">{error.message}</p>}
    </form>
  );
}
