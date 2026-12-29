import {
  fromText,
  LENGTH,
  type Motion,
  type Move,
  type Part,
  type Proof,
  packPart,
  printOf,
  type Request,
  type Ticket,
} from '@prove/witness';
import type { Eye } from './eye.ts';
import { beginFilm, nextMoveFor } from './server.ts';

/** Milliseconds that somebody has for one move. */
const TIME = 3500;
/** Milliseconds between two pictures of the film. */
const EVERY = 95;
/** The film is small. One picture for each move is large, for the person who looks at it. */
const SMALL = { width: 360, height: 480, quality: 0.6 };
const LARGE = { width: 960, height: 1280, quality: 0.8 };

const wait = (time: number) => new Promise((done) => setTimeout(done, time));

function photographer(view: Eye['view'], { width, height, quality }: typeof SMALL) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext('2d');
  if (!pen) throw new Error('This browser cannot read pictures.');
  return () => {
    const video = view instanceof HTMLVideoElement;
    const w = video ? view.videoWidth : view.width;
    const h = video ? view.videoHeight : view.height;
    // The middle, with the same shape on every phone.
    const scale = Math.max(width / w, height / h);
    const [x, y] = [(width - w * scale) / 2, (height - h * scale) / 2];
    pen.drawImage(view, x, y, w * scale, h * scale);
    return new Promise<Uint8Array<ArrayBuffer>>((done, fail) => {
      canvas.toBlob(
        (blob) => {
          if (!blob) return fail(new Error('This browser cannot save pictures.'));
          blob.arrayBuffer().then((buffer) => done(new Uint8Array(buffer)), fail);
        },
        'image/jpeg',
        quality,
      );
    });
  };
}

/** The text of a ticket can be read by everybody. Only the server can write one. */
const read = (sealed: string) =>
  JSON.parse(new TextDecoder().decode(fromText(sealed.split('.')[0] ?? ''))) as Ticket;

/**
 * Films one move after the other. After each one, only a fingerprint goes to the server, which then
 * says the next move. The camera does not stop in between.
 */
export async function record(
  eye: Eye,
  request: Request,
  show: (move: Move, number: number) => void,
  signal: AbortSignal,
): Promise<Proof> {
  let pictures: { at: number; jpeg: Promise<Uint8Array<ArrayBuffer>> }[] = [];
  let motion: Motion[] = [];
  let last = Number.NEGATIVE_INFINITY;
  const small = photographer(eye.view, SMALL);
  const large = photographer(eye.view, LARGE);
  try {
    eye.start(
      (at) => {
        if (at - last < EVERY) return;
        last = at;
        pictures.push({ at, jpeg: small() });
      },
      (value) => motion.push(value),
    );
    let sealed = await beginFilm(request);
    pictures = [];
    motion = [];
    let from = performance.now();
    const parts: Proof['parts'] = [];
    for (let i = 0; i < LENGTH; i++) {
      const { move } = read(sealed).moves[i] as Ticket['moves'][number];
      show(move, i);
      eye.ask?.(move);
      await wait(TIME);
      signal.throwIfAborted();
      const sharp = { at: last, jpeg: large() };
      const to = performance.now();
      const mine = [...pictures.filter(({ at }) => at < sharp.at), sharp];
      const turns = motion;
      pictures = [];
      motion = [];
      const frames = await Promise.all(
        mine.map(
          async ({ at, jpeg }): Promise<Part['frames'][number]> => ({ at, jpeg: await jpeg }),
        ),
      );
      const bytes = packPart({ move, from, to, frames, motion: turns });
      parts.push(bytes);
      sealed = await nextMoveFor(sealed, await printOf(bytes));
      signal.throwIfAborted();
      from = to;
    }
    return { request, sealed, parts };
  } finally {
    eye.stop();
  }
}
