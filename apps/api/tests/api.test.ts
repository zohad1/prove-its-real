import {
  checkSeal,
  LENGTH,
  newKeys,
  packPart,
  printOf,
  type Request,
  requestText,
  type Ticket,
  unseal,
} from '@prove/witness';
import type { FastifyInstance } from 'fastify';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { keysFrom } from '../src/config.ts';

let app: FastifyInstance;
let keys: CryptoKeyPair;
let time: number;
const PRINT = 'a'.repeat(43);

beforeEach(async () => {
  time = 1e12;
  keys = await newKeys();
  app = await createApp({ keys, requestsPerMinute: 100, now: () => time });
});

const post = (url: string, payload: object) => app.inject({ method: 'POST', url, payload });
const begin = async (request = PRINT): Promise<string> =>
  (await post('/api/films', { request })).json().sealed;
const next = (sealed: string, print = PRINT) => post('/api/films/next', { sealed, print });
const open = async (sealed: string) => (await unseal(sealed, keys.publicKey)) as Ticket;

describe('a film', () => {
  it('is signed from the first move to the last, and the file is accepted', async () => {
    const request: Request = { id: 'r', what: 'A flat', from: 'Ali', word: '', at: 5 };
    let sealed = await begin(await printOf(requestText(request)));
    const parts = [];
    for (let i = 0; i < LENGTH; i++) {
      const { move } = (await open(sealed)).moves[i] as Ticket['moves'][number];
      const part = packPart({ move, from: i * 3300, to: i * 3300 + 3200, frames: [], motion: [] });
      parts.push(part);
      time += 3300;
      sealed = (await next(sealed, await printOf(part))).json().sealed;
    }
    // Everybody can check it with the public key alone.
    const key = await crypto.subtle.importKey(
      'jwk',
      (await app.inject('/api/key')).json(),
      { name: 'ECDSA', namedCurve: 'P-256' },
      true,
      ['verify'],
    );
    expect(await checkSeal({ request, sealed, parts }, key)).toHaveProperty('ticket');
    expect((await next(sealed)).statusCode).toBe(409);
  });

  it('gets the same next move however often somebody asks', async () => {
    const first = await begin();
    time += 3000;
    const moves = new Set<string>();
    for (let i = 0; i < 20; i++) {
      const { sealed } = (await next(first, String(i).padStart(43, 'b'))).json();
      moves.add((await open(sealed)).moves[1]?.move as string);
    }
    expect(moves.size).toBe(1);
  });

  it('gets other moves than other films', async () => {
    const moves = await Promise.all(
      Array.from({ length: 40 }, async () => (await open(await begin())).moves[0]?.move),
    );
    expect(new Set(moves).size).toBeGreaterThan(4);
  });

  it('cannot be faster than a person, or wait for hours', async () => {
    const sealed = await begin();
    time += 500;
    expect((await next(sealed)).json().error.message).toBe('That was too fast.');
    time += 20_000;
    expect((await next(sealed)).statusCode).toBe(409);
  });
});

describe('strangers', () => {
  it('cannot bring their own ticket', async () => {
    const sealed = await begin();
    time += 3000;
    expect((await next(`A${sealed.slice(1)}`)).statusCode).toBe(400);
    expect((await next('nothing')).statusCode).toBe(400);
  });

  it.each([
    ['/api/films', {}],
    ['/api/films', { request: 'short' }],
    ['/api/films', { request: PRINT, what: 'the thing itself' }],
    ['/api/films/next', { sealed: 'x'.repeat(7000), print: PRINT }],
    ['/api/films/next', { sealed: 5, print: PRINT }],
  ])('get an answer that says what is wrong: %s %j', async (url, body) => {
    const response = await post(url, body);
    expect(response.statusCode).toBe(400);
    expect(response.json().error.message).toBeTypeOf('string');
  });

  it('cannot ask without end', async () => {
    app = await createApp({ keys, requestsPerMinute: 3 });
    const codes = [];
    for (let i = 0; i < 4; i++) codes.push((await app.inject('/api/key')).statusCode);
    expect(codes).toEqual([200, 200, 200, 429]);
  });
});

describe('the key', () => {
  it('is never given away', async () => {
    expect(Object.keys((await app.inject('/api/key')).json()).sort()).toEqual([
      'crv',
      'kty',
      'x',
      'y',
    ]);
  });

  it('can be read from the environment', async () => {
    const text = JSON.stringify(await crypto.subtle.exportKey('jwk', keys.privateKey));
    const again = await keysFrom(text);
    app = await createApp({ keys: again, requestsPerMinute: 9, now: () => time });
    expect(await open(await begin())).toHaveProperty('film');
    await expect(keysFrom('{"kty":"EC"}')).rejects.toThrow('SIGNING_KEY');
  });
});
