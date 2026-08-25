import { useState } from 'react';
import { useMutation } from '@apollo/client/react';
import type { Column, Issue } from './graphql/board.ts';
import { MOVE_ISSUE, type MoveIssueData } from './graphql/mutations.ts';
import { NewIssueForm } from './NewIssueForm.tsx';

// Native drag and drop. No library — the platform has had this since 2010 and
// the whole feature is four event handlers.
const DRAG_MIME = 'application/x-issue';

function IssueCard({ issue, columnId }: { issue: Issue; columnId: string }) {
  return (
    <article
      className="card"
      draggable
      onDragStart={(event) => {
        event.dataTransfer.setData(DRAG_MIME, JSON.stringify({ id: issue.id, from: columnId }));
        event.dataTransfer.effectAllowed = 'move';
      }}
    >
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

export function BoardColumn({ column }: { column: Column }) {
  const [over, setOver] = useState(false);
  const [moveIssue] = useMutation<MoveIssueData>(MOVE_ISSUE);

  function move(issueId: string, fromColumnId: string) {
    moveIssue({
      variables: { id: issueId, toColumnId: column.id, toPosition: column.issues.length },

      // Written to the cache immediately, before the request leaves. The UI
      // updates on data the server has not confirmed — a promise you must be
      // able to retract. Apollo rolls this write back automatically if the
      // mutation rejects.
      optimisticResponse: {
        moveIssue: { __typename: 'Issue', id: issueId, position: column.issues.length },
      },

      // update() runs TWICE: once against the optimistic write, once against
      // the real server response. It must therefore be idempotent — hence the
      // `.some()` guard below.
      update(cache) {
        // Membership of Column.issues is not derivable from the mutation
        // response, so we edit it by hand. This is the cost of not refetching:
        // a second implementation of "what moving an issue means", living in
        // the client, free to drift from the server's version.
        cache.modify({
          id: cache.identify({ __typename: 'Column', id: fromColumnId }),
          fields: {
            issues: (existing: readonly { __ref: string }[] = [], { readField }) =>
              existing.filter((ref) => readField('id', ref) !== issueId),
          },
        });

        cache.modify({
          id: cache.identify({ __typename: 'Column', id: column.id }),
          fields: {
            issues: (existing: readonly { __ref: string }[] = [], { toReference }) => {
              const ref = toReference({ __typename: 'Issue', id: issueId });
              if (!ref) return existing;
              return existing.some((e) => e.__ref === ref.__ref) ? existing : [...existing, ref];
            },
          },
        });
      },
    }).catch(() => {
      // Rejected move: Apollo has already rolled the optimistic write back, so
      // the card snaps home on its own. Nothing to undo here.
    });
  }

  return (
    <section
      className={over ? 'column over' : 'column'}
      onDragOver={(event) => {
        // Without preventDefault the browser refuses the drop. This is the
        // single most common reason native DnD "does not work".
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);
        const payload = event.dataTransfer.getData(DRAG_MIME);
        if (!payload) return;
        const { id, from } = JSON.parse(payload) as { id: string; from: string };
        if (from === column.id) return;
        move(id, from);
      }}
    >
      <h2>
        {column.name} <span className="muted count">{column.issues.length}</span>
      </h2>
      {column.issues.map((issue) => (
        <IssueCard key={issue.id} issue={issue} columnId={column.id} />
      ))}
      <NewIssueForm columnId={column.id} />
    </section>
  );
}
