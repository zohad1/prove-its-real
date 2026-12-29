import type { Move } from '@prove/witness';
import { PretendPhone, type Trick } from '@prove/witness/simulate';

/** Draws what the pretend phone sees. That takes too long for the page itself. */
export type Order =
  { begin: Trick; seed: number } | { ask: Move; at: number } | { from: number; to: number };

let phone: PretendPhone | null = null;

addEventListener('message', ({ data }: MessageEvent<Order>) => {
  if ('begin' in data) phone = new PretendPhone(data.begin, data.seed);
  if ('ask' in data) phone?.ask(data.ask, data.at);
  if ('from' in data && phone) {
    const { width, height, data: grey } = phone.picture(data.to);
    const pixels = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < grey.length; i++) {
      pixels.fill(grey[i] as number, i * 4, i * 4 + 3);
      pixels[i * 4 + 3] = 255;
    }
    const answer = { at: data.to, pixels, width, height, motion: phone.motion(data.from, data.to) };
    postMessage(answer, { transfer: [pixels.buffer] });
  }
});
