import type { Motion } from '@prove/witness';
import type { Trick } from '@prove/witness/simulate';
import type { Eye } from './eye.ts';
import type { Order } from './pretend.worker.ts';

interface Answer {
  at: number;
  pixels: Uint8ClampedArray<ArrayBuffer>;
  width: number;
  height: number;
  motion: Motion[];
}

/** Milliseconds between two pictures, if the device is fast enough. The recorder takes one after 95. */
const EVERY = 100;

/** A phone in a room that does not exist, held by somebody honest, or by somebody who cheats. */
export function openPretend(trick: Trick, seed: number): Eye {
  const worker = new Worker(new URL('./pretend.worker.ts', import.meta.url), { type: 'module' });
  const send = (order: Order) => worker.postMessage(order);
  const view = document.createElement('canvas');
  view.width = 180;
  view.height = 240;
  const zero = performance.now();
  const now = () => (performance.now() - zero) / 1000;
  let before = 0;
  let timer = 0;
  const next = () => {
    const time = now();
    send({ from: before, to: time });
    before = time;
  };
  send({ begin: trick, seed });
  return {
    view,
    ask: (move) => send({ ask: move, at: now() }),
    start(seen, moved) {
      const pen = view.getContext('2d');
      worker.onmessage = ({ data }: MessageEvent<Answer>) => {
        pen?.putImageData(new ImageData(data.pixels, data.width, data.height), 0, 0);
        for (const { at, turn } of data.motion) moved({ at: at + zero, turn });
        seen(data.at * 1000 + zero);
        timer = window.setTimeout(next, Math.max(0, EVERY - (now() - data.at) * 1000));
      };
      next();
    },
    stop() {
      clearTimeout(timer);
      worker.terminate();
    },
  };
}
