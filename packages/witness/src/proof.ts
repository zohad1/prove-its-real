import type { Motion } from './check.ts';
import type { Move } from './moves.ts';
import { printOf, type Ticket, unseal } from './seal.ts';

type Bytes = Uint8Array<ArrayBuffer>;

/** What somebody asked for. It travels in the link, and the server never sees it. */
export interface Request {
  id: string;
  /** The thing that should be filmed. */
  what: string;
  /** Who asks. */
  from: string;
  /** A word to write on paper and put next to the thing, or empty. */
  word: string;
  at: number;
}

/** What was filmed for one move. */
export interface Part {
  move: Move;
  /** When the move was on the screen, on the clock of the phone. */
  from: number;
  to: number;
  /** Pictures as JPEG. The largest one is sharper than the others. */
  frames: { at: number; jpeg: Bytes }[];
  motion: Motion[];
}

/** The file that goes back to the person who asked. */
export interface Proof {
  request: Request;
  sealed: string;
  /** The bytes of each part, exactly as they were when the fingerprint was taken. */
  parts: Bytes[];
}

const MARK = 'its-real-1';
/** Limits for files from strangers. */
const MOST_FRAMES = 200;
const SIDE = 4;

const encode = (text: string): Bytes => new TextEncoder().encode(text);

function glue(pieces: readonly Uint8Array[]): Bytes {
  const all = new Uint8Array(pieces.reduce((sum, piece) => sum + piece.length, 0));
  let place = 0;
  for (const piece of pieces) {
    all.set(piece, place);
    place += piece.length;
  }
  return all;
}

/** A description as JSON behind its length, then the contents without gaps. */
function wrap(head: unknown, contents: readonly Uint8Array[]): Bytes {
  const text = encode(JSON.stringify(head));
  const length = new Uint8Array(4);
  new DataView(length.buffer).setUint32(0, text.length, true);
  return glue([length, text, ...contents]);
}

function unwrap(bytes: Bytes): {
  head: unknown;
  take: (size: number) => Bytes;
  done: () => boolean;
} {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const start = 4 + view.getUint32(0, true);
  if (start > bytes.length) throw new Error('The file is too short.');
  const head: unknown = JSON.parse(new TextDecoder().decode(bytes.subarray(4, start)));
  let place = start;
  return {
    head,
    take(size) {
      if (!(Number.isInteger(size) && size >= 0 && place + size <= bytes.length)) {
        throw new Error('The file is too short.');
      }
      place += size;
      return bytes.slice(place - size, place);
    },
    done: () => place === bytes.length,
  };
}

export function packPart({ move, from, to, frames, motion }: Part): Bytes {
  const values = Float64Array.from(motion.flatMap(({ at, turn }) => [at, ...turn]));
  return wrap(
    {
      move,
      from,
      to,
      motion: motion.length,
      frames: frames.map(({ at, jpeg }) => [at, jpeg.length]),
    },
    [...frames.map(({ jpeg }) => jpeg), new Uint8Array(values.buffer)],
  );
}

const isNumber = (value: unknown): value is number => Number.isFinite(value);

export function unpackPart(bytes: Bytes): Part {
  const { head, take, done } = unwrap(bytes);
  const { move, from, to, motion, frames } = head as {
    move: Move;
    from: number;
    to: number;
    motion: number;
    frames: [number, number][];
  };
  if (![from, to].every(isNumber) || frames.length > MOST_FRAMES) throw new Error('Not a film.');
  const pictures = frames.map(([at, size]) => {
    if (!isNumber(at)) throw new Error('Not a film.');
    return { at, jpeg: take(size) };
  });
  const values = new Float64Array(take(motion * SIDE * 8).buffer);
  if (!values.every(isNumber) || !done()) throw new Error('Not a film.');
  return {
    move,
    from,
    to,
    frames: pictures,
    motion: Array.from({ length: motion }, (_, i) => {
      const [at, x, y, z] = values.subarray(i * SIDE, (i + 1) * SIDE) as unknown as [
        number,
        number,
        number,
        number,
      ];
      return { at, turn: [x, y, z] };
    }),
  };
}

export const packProof = ({ request, sealed, parts }: Proof): Bytes =>
  wrap({ mark: MARK, request, sealed, parts: parts.map(({ length }) => length) }, parts);

const isText = (value: unknown, most: number): value is string =>
  typeof value === 'string' && value.length <= most;

export function isRequest(value: unknown): value is Request {
  const { id, what, from, word, at } = (value ?? {}) as Request;
  return (
    isText(id, 60) && isText(what, 300) && isText(from, 60) && isText(word, 40) && isNumber(at)
  );
}

/** Null if the file is damaged, or is something else. */
export function unpackProof(bytes: Bytes): Proof | null {
  try {
    const { head, take, done } = unwrap(bytes);
    const { mark, request, sealed, parts } = head as {
      mark: string;
      request: unknown;
      sealed: string;
      parts: number[];
    };
    if (mark !== MARK || !isRequest(request) || !isText(sealed, 8000) || parts.length > 20)
      return null;
    const contents = parts.map(take);
    return done() ? { request, sealed, parts: contents } : null;
  } catch {
    return null;
  }
}

/** The request as one text, always with the same order, so that it always has one fingerprint. */
export const requestText = ({ id, what, from, word, at }: Request) =>
  JSON.stringify([id, what, from, word, at]);

/** The film may last a little longer on the phone than on the server, because messages take time. */
const LATE = 2500;

export type SealProblem = 'signature' | 'request' | 'changed' | 'moves' | 'time';

/** Compares the file with what the server signed. Gives the ticket, or what is wrong. */
export async function checkSeal(
  proof: Proof,
  key: CryptoKey,
): Promise<{ ticket: Ticket; parts: Part[] } | { problem: SealProblem }> {
  const ticket = await unseal(proof.sealed, key);
  if (!ticket) return { problem: 'signature' };
  if (ticket.request !== (await printOf(requestText(proof.request)))) return { problem: 'request' };
  const { moves, prints } = ticket;
  if (prints.length !== moves.length || proof.parts.length !== prints.length)
    return { problem: 'moves' };
  for (const [i, bytes] of proof.parts.entries()) {
    if (prints[i]?.print !== (await printOf(bytes))) return { problem: 'changed' };
  }
  let parts: Part[];
  try {
    parts = proof.parts.map(unpackPart);
  } catch {
    return { problem: 'changed' };
  }
  let before = Number.NEGATIVE_INFINITY;
  for (const [i, { move, from, to }] of parts.entries()) {
    const asked = moves[i] as Ticket['moves'][number];
    const answered = prints[i] as Ticket['prints'][number];
    if (move !== asked.move || from < before || to <= from) return { problem: 'moves' };
    // Nobody may take more time for a part than the server has waited for it.
    if (Math.abs(answered.at - asked.at - (to - from)) > LATE) return { problem: 'time' };
    before = to;
  }
  return { ticket, parts };
}
