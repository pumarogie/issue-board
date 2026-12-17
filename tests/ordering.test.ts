import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { Mutation } from '../server/resolvers/mutation.ts';
import { createLoaders } from '../server/loaders.ts';

test('moves and concurrent appends preserve the visible order', async () => {
  if (!process.env.BOARD_TEST_URL) throw new Error('Use an empty migrated BOARD_TEST_URL');
  process.env.DATABASE_URL = process.env.BOARD_TEST_URL;
  const { prisma } = await import('../server/db.ts');
  try {
    assert.equal(await prisma.column.count(), 0, 'Use an empty disposable database');
    const user = await prisma.user.create({ data: { name: 'Test', color: 'blue' } });
    const ctx = { prisma, currentUserId: user.id, loaders: createLoaders(prisma) };
    const columns = await Promise.all([0, 1].map(position =>
      prisma.column.create({ data: { name: String(position), position } })));
    const [a,b] = columns.map(c => c.id) as [string, string];
    const add = (title: string) => Mutation.createIssue(null, { columnId:a, title }, ctx);
    const move = (id: string, toColumnId: string, toPosition: number) =>
      Mutation.moveIssue(null, {id, toColumnId, toPosition}, ctx);
    const list = () => prisma.issue.findMany({ where: { columnId:a }, orderBy:{position:'asc'} });
    const first = await add('first');
    await add('second');
    await add('third');
    await move(first.id, b, 0);
    await move(first.id, a, 2);
    assert.deepEqual((await list()).map(i => i.title), ['second','third','first']);
    await move(first.id, a, 0);
    assert.deepEqual((await list()).map(i => i.title), ['first','second','third']);
    await Promise.all(Array.from({length: 8}, (_, i) => add('parallel ' + i)));
    assert.deepEqual((await list()).map(i => i.position), Array.from({length:11}, (_, i) => i));
  } finally {
    await prisma.$disconnect();
  }
});
