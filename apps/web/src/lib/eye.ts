import type { Motion, Move } from '@prove/witness';

/** Something that films: the phone of a person, or the pretend phone. Times are `performance.now()`. */
export interface Eye {
  view: HTMLVideoElement | HTMLCanvasElement;
  /** Calls back for each new picture in `view`, and for each value of the motion sensor. */
  start: (seen: (at: number) => void, moved: (motion: Motion) => void) => void;
  /** Only the pretend phone has to be told. People read it. */
  ask?: (move: Move) => void;
  stop: () => void;
}
