/**
 * GraphQL has no Date scalar. The schema declares `createdAt: String!`, Prisma
 * hands back a JS Date, and something has to bridge the two — identically for
 * Issue and for Comment.
 *
 * Without this, GraphQL's String serialiser falls back to String(value) and the
 * client receives "Tue Aug 25 2026 18:28:50 GMT+0000 (Coordinated Universal
 * Time)" instead of something parseable.
 *
 * The grown-up version of this idea is a custom DateTime scalar, which coerces
 * once in the schema rather than once per type. This is that idea at the size
 * this project needs.
 *
 * Its own file rather than resolvers/index.ts, because index.ts imports issue.ts
 * and comment.ts — importing back would be a genuine runtime cycle.
 */
export const createdAt = (parent: { createdAt: Date }) => parent.createdAt.toISOString();
