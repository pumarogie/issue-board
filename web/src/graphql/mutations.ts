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

// The selection set here is the minimum the cache needs to patch itself: the
// id to find the entity by, and the one field that actually changed.
//
// It is NOT enough to move the card. `position` lives on the Issue entity, but
// which column the issue appears in is a property of Column.issues — a
// different entity's field. Apollo will happily write this response and leave
// the card exactly where it was. That gap is what the update() function in
// BoardColumn.tsx exists to close.
export const MOVE_ISSUE = gql`
  mutation MoveIssue($id: ID!, $toColumnId: ID!, $toPosition: Int!) {
    moveIssue(id: $id, toColumnId: $toColumnId, toPosition: $toPosition) {
      id
      position
    }
  }
`;

export type MoveIssueData = {
  moveIssue: { __typename: 'Issue'; id: string; position: number };
};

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
