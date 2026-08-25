import type { ApolloCache } from '@apollo/client';

/**
 * Moves an issue between columns in the Apollo cache.
 *
 * This function is a second implementation of `moveIssue` in
 * `server/resolvers/mutation.ts`. The server owns what moving an issue means;
 * this owns what it looks like in the client's cache, and the two are free to
 * drift. That is the standing cost of patching the cache instead of refetching
 * the board — refetching cannot drift, and costs a round trip. Neither option
 * is free; the choice is per mutation, not global.
 *
 * Why by hand at all: which column an issue sits in is a property of
 * `Column.issues`, not of the Issue entity. A mutation or subscription payload
 * describing the Issue therefore cannot move the card on its own, however many
 * fields it returns.
 *
 * Two callers, and the only difference between them is who knows the source
 * column:
 *   - the mutation made the move, so it passes exactly one fromColumnId
 *   - the subscription is told where the issue LANDED and never where from, so
 *     it passes every column and lets the removal pass sweep
 *
 * Takes column ids rather than cache keys deliberately: `cache.modify` treats
 * `id: undefined` as ROOT_QUERY, so `cache.identify` is called here, once,
 * where the result can be checked.
 */
export function applyIssueMove(
  cache: ApolloCache,
  move: {
    issueId: string;
    toColumnId: string;
    /** Every column that might still hold a stale reference to the issue. */
    fromColumnIds: readonly string[];
  },
): void {
  const { issueId, toColumnId, fromColumnIds } = move;

  const target = cache.identify({ __typename: 'Column', id: toColumnId });
  if (!target) return;

  for (const fromColumnId of fromColumnIds) {
    if (fromColumnId === toColumnId) continue;

    const source = cache.identify({ __typename: 'Column', id: fromColumnId });
    if (!source) continue;

    cache.modify({
      id: source,
      fields: {
        issues: (existing: readonly { __ref: string }[] = [], { readField }) =>
          existing.filter((ref) => readField('id', ref) !== issueId),
      },
    });
  }

  cache.modify({
    id: target,
    fields: {
      issues: (existing: readonly { __ref: string }[] = [], { toReference }) => {
        const ref = toReference({ __typename: 'Issue', id: issueId });
        if (!ref) return existing;
        // Idempotent or bust. The tab that made the move applies it three
        // times: the optimistic write, the server response, and its own echo
        // of the subscription. Without this guard the card appears three times
        // and the column header count is wrong.
        return existing.some((e) => e.__ref === ref.__ref) ? existing : [...existing, ref];
      },
    },
  });
}
