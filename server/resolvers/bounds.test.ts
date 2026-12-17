import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { buildSchema } from 'graphql';
import type { GraphQLContext } from '../context.ts';
import { Mutation } from './mutation.ts';
import { Query } from './query.ts';

test('the published schema builds', () => {
  const schema = buildSchema(readFileSync(new URL('../schema.graphql', import.meta.url), 'utf8'));
  assert.ok(schema.getQueryType()?.getFields().issues);
});

test('out-of-range pagination and negative moves fail before database access', async () => {
  const context = {} as GraphQLContext;
  for (const first of [-1, 101]) {
    await assert.rejects(Query.issues(null, { first }, context), /first must be between/);
  }
  await assert.rejects(
    Mutation.moveIssue(null, { id: 'a', toColumnId: 'b', toPosition: -1 }, context),
    /Position must be non-negative/,
  );
});
