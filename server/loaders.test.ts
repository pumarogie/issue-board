import test from 'node:test';
import assert from 'node:assert/strict';
import { groupBy } from './loaders.ts';

// groupBy is the whole reason a DataLoader can silently corrupt a response:
// the batch function must answer in key order, one entry per key. Postgres
// returns rows in whatever order suits it. These are the three ways that goes
// wrong.
type Row = { id: string; parent: string };
const key = (row: Row) => row.parent;

test('returns buckets in key order, not row order', () => {
  const rows: Row[] = [
    { id: 'c', parent: 'b' },
    { id: 'a', parent: 'a' },
    { id: 'b', parent: 'b' },
  ];
  const result = groupBy(rows, key, ['a', 'b']);
  assert.deepEqual(
    result.map((bucket) => bucket.map((row) => row.id)),
    [['a'], ['c', 'b']],
  );
});

test('a key with no rows gets an empty array, never undefined', () => {
  // [Comment!]! would throw "Cannot return null for non-nullable field" on
  // undefined, so this case is a correctness bug, not a cosmetic one.
  const result = groupBy([{ id: 'a', parent: 'a' }], key, ['a', 'missing']);
  assert.deepEqual(result[1], []);
});

test('output length always matches key length', () => {
  // DataLoader throws if these disagree. Better to catch it here.
  const keys = ['a', 'b', 'c', 'd'];
  assert.equal(groupBy([{ id: 'x', parent: 'b' }], key, keys).length, keys.length);
});
