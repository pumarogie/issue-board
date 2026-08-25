import { gql } from '@apollo/client';

export const CREATE_ISSUE = gql`
  mutation CreateIssue($columnId: ID!, $title: String!) {
    createIssue(columnId: $columnId, title: $title) {
      id
      title
      position
      author {
        id
        name
        color
      }
      comments {
        id
      }
    }
  }
`;

// A mutation's selection set is not decoration — it is what the client gets
// back to update itself with. Ask for too little and the cache cannot patch
// itself, which is exactly the corner phase 4 works out of.
export type CreateIssueData = {
  createIssue: {
    id: string;
    title: string;
    position: number;
    author: { id: string; name: string; color: string };
    comments: { id: string }[];
  };
};
