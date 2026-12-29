import { type Move, nextMove } from '../../../packages/witness/src/moves.ts';

/**
 * Chooses the moves of a film from its number and a secret. Nobody can guess the next one, and
 * asking again gives the same answer. So nobody can answer one question many times until the server
 * asks for a move that they have an old film of, and the server does not have to remember anything.
 */
export async function dealer(privateKey: CryptoKey) {
  const { d } = await crypto.subtle.exportKey('jwk', privateKey);
  const secret = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(`moves ${d}`),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return async (film: string, before: readonly Move[]): Promise<Move> => {
    const text = new TextEncoder().encode(`${film} ${before.length}`);
    const bytes = await crypto.subtle.sign('HMAC', secret, text);
    return nextMove(before, () => new DataView(bytes).getUint32(0) / 2 ** 32);
  };
}
