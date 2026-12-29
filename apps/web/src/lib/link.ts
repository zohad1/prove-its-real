import { fromText, isRequest, type Request, toText } from '@prove/witness';

/** The request is behind the # of the link. Browsers never send that part to a server. */
export const linkTo = (request: Request) =>
  `${location.origin}/#/film/${toText(new TextEncoder().encode(JSON.stringify(request)))}`;

export function requestFrom(text: string): Request | null {
  try {
    const request: unknown = JSON.parse(new TextDecoder().decode(fromText(text)));
    return isRequest(request) ? request : null;
  } catch {
    return null;
  }
}

/** Easy to write by hand, and to read on a small picture. */
const WORDS =
  'mango lamp river kite button garden pepper window camel ladder cotton anchor basket tiger pillow rocket spoon bridge carpet lemon'.split(
    ' ',
  );
const pick = () => WORDS[(crypto.getRandomValues(new Uint32Array(1))[0] as number) % WORDS.length];

export const newRequest = (what: string, from: string, withWord: boolean): Request => ({
  id: crypto.randomUUID(),
  what: what.trim(),
  from: from.trim(),
  word: withWord ? `${pick()} ${pick()}` : '',
  at: Date.now(),
});
