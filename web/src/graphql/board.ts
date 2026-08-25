import { gql } from '@apollo/client';

// Naming the operation ("Board") is not decoration. It is what shows up in the
// server log, in Apollo Devtools, and in the request payload — the only handle
// you get, since every operation posts to the same URL.
export const BOARD_QUERY = gql`
  query Board {
    board {
      id
      name
      issues {
        id
        title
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
  }
`;

export type User = { id: string; name: string; color: string };
export type Issue = { id: string; title: string; author: User; comments: { id: string }[] };
export type Column = { id: string; name: string; issues: Issue[] };
export type BoardData = { board: Column[] };
