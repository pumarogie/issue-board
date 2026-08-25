import type { ApolloServerPlugin } from '@apollo/server';
import { sqlCounter } from '../db.ts';

// This plugin is documentation that runs. The hook names ARE the GraphQL
// request lifecycle, in the order the server executes them:
//
//   requestDidStart -> parse -> validate -> didResolveOperation
//                   -> executionDidStart -> [ every resolver ] -> willSendResponse
//
// Parse and validate happen once per request against the query document.
// Execution walks the resolver tree, calling one resolver per field per object,
// which is why anything expensive inside a resolver multiplies.
//
// CAVEAT: Apollo Server plugins only see the HTTP transport. Subscription
// pushes run through graphql-ws and never reach these hooks, so their SQL lands
// in the log AFTER the last willSendResponse and keeps incrementing a counter
// nobody reset. If the number looks impossible, that is why — a second
// transport means a second observability story, not a free ride on this one.
export const lifecycleLoggingPlugin: ApolloServerPlugin = {
  async requestDidStart(request) {
    const startedAt = performance.now();
    sqlCounter.reset();

    const operation = request.request.operationName ?? '(anonymous)';
    console.log(`\n▶ requestDidStart  ${operation}`);

    return {
      async parsingDidStart() {
        console.log('  · parse      query string -> AST');
      },
      async validationDidStart() {
        console.log('  · validate   AST vs schema (this is where typos are caught, before any DB call)');
      },
      async didResolveOperation() {
        console.log('  · resolved   operation selected from the document');
      },
      async executionDidStart() {
        console.log('  · execute    walking the resolver tree — SQL below');
      },
      async willSendResponse(response) {
        const ms = (performance.now() - startedAt).toFixed(1);
        const errors = response.errors?.length ?? 0;
        console.log(
          `◀ willSendResponse ${operation}  ${ms}ms  ` +
            `sql=${sqlCounter.read()}  errors=${errors}`,
        );
      },
    };
  },
};
