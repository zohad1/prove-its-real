import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from '../apps/api/src/app.ts';
import { config, keysFrom } from '../apps/api/src/config.ts';

/**
 * The same server as `apps/api`, as one function on Vercel. Several of them can run at once, so the
 * key has to come from outside. `npm run key` makes one.
 *
 * Vercel compiles each file to JavaScript, but a package of this repository still points to its
 * TypeScript. So everything that runs here is imported by its path, not by the name of the package.
 */
if (!config.signingKey) throw new Error('SIGNING_KEY is missing.');

const app = await createApp({
  keys: await keysFrom(config.signingKey),
  requestsPerMinute: config.requestsPerMinute,
  logger: true,
  isBehindProxy: true,
});
await app.ready();

export default (request: IncomingMessage, response: ServerResponse) => {
  app.server.emit('request', request, response);
};
