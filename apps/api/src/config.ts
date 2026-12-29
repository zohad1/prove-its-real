import { newKeys, readKey } from '../../../packages/witness/src/seal.ts';

/**
 * The key that signs, from the environment. Without one, a new key is made, which is enough to try
 * things out: proofs that were signed before cannot be checked any more after a restart.
 */
export async function keysFrom(text: string | undefined): Promise<CryptoKeyPair> {
  if (!text) return newKeys();
  const { kty, crv, x, y, d } = JSON.parse(text) as JsonWebKey;
  if (!x || !y || !d) throw new Error('SIGNING_KEY is not a private key.');
  return {
    privateKey: await readKey({ kty, crv, x, y, d }, 'sign'),
    publicKey: await readKey({ kty, crv, x, y }, 'verify'),
  };
}

export const config = {
  port: Number(process.env.PORT ?? 3003),
  host: process.env.HOST ?? '127.0.0.1',
  signingKey: process.env.SIGNING_KEY,
  /** Requests a minute from one address. A film needs seven. */
  requestsPerMinute: Number(process.env.REQUESTS_PER_MINUTE ?? 60),
};
