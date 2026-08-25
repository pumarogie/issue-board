# Issue Board

A Kanban issue board built to learn the GraphQL request lifecycle end to end:
React + Apollo Client 4, Apollo Server 5, Prisma 7, PostgreSQL.

TypeScript runs directly — Node 25 strips types natively, so there is no build
step and no `tsx`. `node server/index.ts` is the whole story.

The explanatory comments in the source are the point of this repo. The git log
is phase-shaped: each commit is one lesson, and `git log --oneline` reads as the
table of contents.

## Setup

```bash
cp .env.example .env    # first — the scripts below throw without it
npm install
npm run db:up           # Postgres 17 in Docker, waits for healthy
npm run migrate         # applies prisma/migrations
npm run seed            # 4 users, 3 columns, 12 issues, 36 comments
```

`cp .env.example .env` is genuinely step one. `node --env-file=.env` throws on a
missing file (it is not `--env-file-if-exists`), and `prisma.config.ts` calls
`process.loadEnvFile('.env')`, which throws too.

Then, in two terminals:

```bash
npm run dev:server      # watch mode, prints the request lifecycle and every SQL statement
npm run dev:web         # Vite
```

Open http://localhost:5173.

## Ports

| Port | What |
|------|------|
| 5173 | Vite dev server — the board |
| 4000 | GraphQL over HTTP **and** WebSocket, both on `/graphql` |
| 5433 | Postgres in Docker — **not** 5432, which a local install usually owns |

HTTP and WebSocket share `/graphql` on purpose: the upgrade handshake is routed
by `node:http` before Express sees it, and GraphQL Network Inspector only
recognises graphql-ws traffic on a `/graphql` endpoint.

## Scripts

| Script | What |
|--------|------|
| `npm run db:up` / `db:down` | Start / stop the Postgres container |
| `npm run db:reset` | Drop, re-migrate, re-seed |
| `npm run db:studio` | Prisma Studio |
| `npm run migrate` | `prisma migrate dev` |
| `npm run generate` | Regenerate the client into `prisma/generated/` |
| `npm run seed` | Deterministic seed — same rows every time, so SQL counts are comparable |
| `npm run dev:server` | GraphQL server, watch mode |
| `npm run debug:server` | Same with `--inspect`, for `chrome://inspect` breakpoints in resolvers |
| `npm run dev:web` | Vite |
| `npm run typecheck` | `tsc --noEmit` — also catches syntax Node cannot erase |
| `npm test` | `node --test` |

## Reading the server log

Every HTTP request prints its lifecycle, then a summary:

```
▶ requestDidStart  Board
  · parse      query string -> AST
  · validate   AST vs schema
  · resolved   operation selected from the document
  · execute    walking the resolver tree — SQL below
  SQL#  1  ...
◀ willSendResponse Board  12.1ms  sql=4  errors=0
```

`sql=` is the number of statements that one GraphQL request cost. It is the
only place an N+1 is visible — the browser sees one POST either way.

Subscription pushes do not appear here. Apollo Server plugins only observe the
HTTP transport, so WebSocket traffic bypasses these hooks entirely.
