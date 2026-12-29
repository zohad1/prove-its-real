import { printOf, type Request, readKey, requestText } from '@prove/witness';

async function call(path: string, body?: object): Promise<unknown> {
  const response = await fetch(path, {
    ...(body && {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
    signal: AbortSignal.timeout(6000),
  }).catch(() => null);
  if (!response) throw new Error('There is no connection to the server.');
  const answer: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const { error } = (answer ?? {}) as { error?: { message?: string } };
    throw new Error(error?.message ?? 'The server does not answer.');
  }
  return answer;
}

/** The server gets a fingerprint of the request, and not the request. */
export async function beginFilm(request: Request): Promise<string> {
  const print = await printOf(requestText(request));
  return ((await call('/api/films', { request: print })) as { sealed: string }).sealed;
}

export const nextMoveFor = async (sealed: string, print: string): Promise<string> =>
  ((await call('/api/films/next', { sealed, print })) as { sealed: string }).sealed;

const NAME = 'server-key';

/** The key that all proofs are checked with. It is kept, so that checking also works offline. */
export async function serverKey(): Promise<CryptoKey> {
  const fresh = (await call('/api/key').catch(() => null)) as JsonWebKey | null;
  if (fresh) {
    try {
      localStorage.setItem(NAME, JSON.stringify(fresh));
    } catch {
      // Then it is fetched again next time.
    }
  }
  const text = fresh ? null : localStorage.getItem(NAME);
  const key = fresh ?? (text && (JSON.parse(text) as JsonWebKey));
  if (!key) throw new Error('To check a film for the first time, you need a connection.');
  return readKey(key, 'verify');
}
