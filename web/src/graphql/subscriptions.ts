import { gql } from '@apollo/client';

// `column { id }` is what makes this event actionable: without it a subscriber
// knows an issue moved but not where to.
export const ISSUE_MOVED = gql`
  subscription IssueMoved {
    issueMoved {
      id
      position
      column {
        id
      }
    }
  }
`;

export type IssueMovedData = {
  issueMoved: { __typename: 'Issue'; id: string; position: number; column: { id: string } };
};
