import { Query } from './query.ts';
import { Mutation } from './mutation.ts';
import { Column } from './column.ts';
import { Issue } from './issue.ts';
import { Comment } from './comment.ts';
import { Subscription } from './subscription.ts';

// One file per GraphQL type. The resolver map is the only place they meet.
export const resolvers = { Query, Mutation, Subscription, Column, Issue, Comment };
