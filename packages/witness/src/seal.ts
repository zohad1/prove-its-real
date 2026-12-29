import type { Move } from './moves.ts';

/**
 * What the server confirms about a film, without ever seeing it: which moves it asked for, when,
 * and a fingerprint of what was filmed after each one.
 */
export interface Ticket {
  film: string;
  /** Fingerprint of the request that this film answers. */
  request: string;
  moves: { move: Move; at: number }[];
  /** `at` is the time when the server got the fingerprint. */
  prints: { print: string; at: number }[];
}

type Bytes = Uint8Array<ArrayBuffer>;
const KEY = { name: 'ECDSA', namedCurve: 'P-256' } as const;
const SIGN = { name: 'ECDSA', hash: 'SHA-256' } as const;

export function toText(bytes: Bytes): string {
  let all = '';
  for (let i = 0; i < bytes.length; i += 8192)
    all += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(all).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}
export const fromText = (text: string): Bytes =>
  Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (one) => one.charCodeAt(0));

const encode = (text: string): Bytes => new TextEncoder().encode(text);

/** Two contents never have the same fingerprint, and it says nothing about the content. */
export async function printOf(content: Bytes | string): Promise<string> {
  const bytes = typeof content === 'string' ? encode(content) : content;
  return toText(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)));
}

export const newKeys = () => crypto.subtle.generateKey(KEY, true, ['sign', 'verify']);
export const readKey = (key: JsonWebKey, use: 'sign' | 'verify') =>
  crypto.subtle.importKey('jwk', { ...key, key_ops: [use], ext: true }, KEY, true, [use]);

/** The ticket as text, then a dot, then the signature. */
export async function seal(ticket: Ticket, key: CryptoKey): Promise<string> {
  const text = toText(encode(JSON.stringify(ticket)));
  const signature = await crypto.subtle.sign(SIGN, key, encode(text));
  return `${text}.${toText(new Uint8Array(signature))}`;
}

/** Null if the signature is not from this key, or the text is something else. */
export async function unseal(sealed: string, key: CryptoKey): Promise<Ticket | null> {
  try {
    const [text = '', signature = '', ...more] = sealed.split('.');
    const fits = await crypto.subtle.verify(SIGN, key, fromText(signature), encode(text));
    if (!fits || more.length) return null;
    return JSON.parse(new TextDecoder().decode(fromText(text))) as Ticket;
  } catch {
    return null;
  }
}
