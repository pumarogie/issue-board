import { EventEmitter, on } from 'node:events';

// No PubSub library. Node's EventEmitter plus events.on() already gives an
// async iterator, which is exactly the shape a subscription resolver must
// return.
const emitter = new EventEmitter();
// Every open WebSocket adds a listener; the default limit of 10 would start
// printing warnings at the eleventh browser tab.
emitter.setMaxListeners(0);

export type Events = {
  issueMoved: { id: string };
};

export function publish<K extends keyof Events>(event: K, payload: Events[K]): void {
  emitter.emit(event, payload);
}

export async function* subscribe<K extends keyof Events>(event: K): AsyncGenerator<Events[K]> {
  // events.on yields the emit arguments as an array, and cleans up its listener
  // when the consumer stops iterating — which graphql-ws does on unsubscribe.
  for await (const [payload] of on(emitter, event)) {
    yield payload as Events[K];
  }
}

// ponytail: in-process only. Two server instances would each broadcast to just
// their own sockets. Swap the emitter for Redis pub/sub the day you run more
// than one process — the publish/subscribe signature above does not change.
