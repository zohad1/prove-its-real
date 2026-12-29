import rateLimit from '@fastify/rate-limit';
import Fastify, { type FastifyInstance } from 'fastify';
import { LENGTH } from '../../../packages/witness/src/moves.ts';
import { seal, type Ticket, unseal } from '../../../packages/witness/src/seal.ts';
import { dealer } from './dealer.ts';

interface Options {
  keys: CryptoKeyPair;
  requestsPerMinute: number;
  logger?: boolean;
  /** Takes the address of a visitor from the header that the proxy sets. */
  isBehindProxy?: boolean;
  now?: () => number;
}

/** Milliseconds between a move and its film. Faster is not possible, and slower gives time to cheat. */
const TIME = { least: 2000, most: 9000 };

const print = { type: 'string', pattern: '^[A-Za-z0-9_-]{43}$' };
const body = (properties: Record<string, object>) => ({
  body: {
    type: 'object',
    additionalProperties: false,
    required: Object.keys(properties),
    properties,
  },
});

export async function createApp(options: Options): Promise<FastifyInstance> {
  const { keys, requestsPerMinute, logger = false, isBehindProxy = false } = options;
  const { now = Date.now } = options;
  const deal = await dealer(keys.privateKey);
  const app = Fastify({
    trustProxy: isBehindProxy,
    // Addresses are used for the limit, in memory. They are never written down.
    logger: logger ? { serializers: { req: ({ method, url }) => ({ method, url }) } } : false,
    bodyLimit: 8192,
    // Wrong fields are refused, not silently dropped.
    ajv: { customOptions: { removeAdditional: false, coerceTypes: false } },
  });
  await app.register(rateLimit, { max: requestsPerMinute, timeWindow: '1 minute' });

  app.setErrorHandler((error: Error & { statusCode?: number }, request, reply) => {
    const status = error.statusCode ?? 500;
    if (status >= 500) request.log.error(error);
    const message = status >= 500 ? 'The server is not available.' : error.message;
    return reply.code(status).send({ error: { message } });
  });

  const refuse = (status: number, message: string) =>
    Object.assign(new Error(message), { statusCode: status });

  app.get('/api/health', async () => ({ status: 'ok' }));

  /** With this key, everybody can check a proof, also without this server. */
  app.get('/api/key', async (_, reply) => {
    reply.header('cache-control', 'public, max-age=3600');
    const { kty, crv, x, y } = await crypto.subtle.exportKey('jwk', keys.publicKey);
    return { kty, crv, x, y };
  });

  /** Begins a film, and asks for the first move. */
  app.post<{ Body: { request: string } }>(
    '/api/films',
    { schema: body({ request: print }) },
    async ({ body: { request } }, reply) => {
      const film = crypto.randomUUID();
      const moves = [{ move: await deal(film, []), at: now() }];
      const ticket: Ticket = { film, request, moves, prints: [] };
      return reply.code(201).send({ sealed: await seal(ticket, keys.privateKey) });
    },
  );

  /** Takes the fingerprint of what was filmed, and asks for the next move, or ends the film. */
  app.post<{ Body: { sealed: string; print: string } }>(
    '/api/films/next',
    { schema: body({ sealed: { type: 'string', maxLength: 6000 }, print }) },
    async ({ body: { sealed, print } }) => {
      const ticket = await unseal(sealed, keys.publicKey);
      if (!ticket) throw refuse(400, 'This ticket is not from here.');
      const { film, moves, prints } = ticket;
      const last = moves.at(-1);
      if (!last || prints.length >= moves.length) throw refuse(409, 'This film has ended.');
      const at = now();
      if (at - last.at < TIME.least) throw refuse(409, 'That was too fast.');
      if (at - last.at > TIME.most) throw refuse(409, 'That took too long. Start again.');
      const next: Ticket = { ...ticket, prints: [...prints, { print, at }] };
      if (moves.length < LENGTH) {
        const move = await deal(
          film,
          moves.map((one) => one.move),
        );
        next.moves = [...moves, { move, at: now() }];
      }
      return { sealed: await seal(next, keys.privateKey) };
    },
  );

  return app;
}
