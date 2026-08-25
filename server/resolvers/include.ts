// While the architecture is "one resolver fetches the whole tree", EVERY entry
// point that returns an Issue has to fetch the same relations — Query.issue,
// Mutation.createIssue, Mutation.moveIssue. Miss one and you get
// "Cannot return null for non-nullable field Issue.author" at runtime, because
// the default resolver reads parent.author and finds undefined.
//
// One shared constant instead of the same include copy-pasted into four
// resolvers. That this constant has to exist at all is the argument against the
// architecture: the root of the graph should not know how deep the graph goes.
// Phase 3 deletes this file.
export const ISSUE_TREE = {
  author: true,
  comments: { orderBy: { createdAt: 'asc' }, include: { author: true } },
} as const;
