import { GraphQLError } from 'graphql';

// The failure is deterministic — always this one issue — so the exercise gives
// the same response every run and you can diff it.
const CURSED_ISSUE_ID = 'issue_2';

function scoreOrThrow(issue: { id: string; title: string }) {
  if (issue.id === CURSED_ISSUE_ID) {
    throw new GraphQLError('risk scoring service is unavailable', {
      extensions: { code: 'DOWNSTREAM_UNAVAILABLE', issueId: issue.id },
    });
  }
  return issue.title.length;
}

// Two resolvers, identical bodies. The blast radius difference lives entirely
// in the schema's `!`, not here — which is the point. Nullability is a
// contract decision, and the resolver cannot see it.
export const Issue = {
  createdAt: (parent: { createdAt: Date }) => parent.createdAt.toISOString(),
  riskScore: scoreOrThrow,
  riskScoreStrict: scoreOrThrow,
};
