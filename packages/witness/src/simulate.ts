import type { Film, Frame, Motion, Step } from './check.ts';
import { kindOf, LENGTH, type Move, nextMove } from './moves.ts';
import { emptyPicture, type Picture } from './picture.ts';
import { around, join, type Rotation, STILL, turned, type Vector } from './turn.ts';

/** Films that do not exist, to test the check: rooms with things, a hand that shakes, a sensor. */

export type Trick =
  /** Somebody really films a real thing. */
  | 'none'
  /** A printed photo, or one on a screen, is filmed live. */
  | 'photo'
  /** An old film runs on a screen, and the screen is filmed live. */
  | 'film-on-screen'
  /** An old film is put in place of the camera, while the phone is moved as asked. */
  | 'old-film'
  /** An old film with its own sensor values. Everything fits together, but nobody asked for it. */
  | 'old-everything';

const WIDTH = 180;
const HEIGHT = 240;
const RATE = 10;
const SENSOR = 60;
/** The picture is read from top to bottom, and that takes time, in seconds. */
const SHUTTER = 0.018;

type Dice = () => number;
export function diceOf(seed: number): Dice {
  let state = (seed * 2654435761) % 4294967296;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const between = (dice: Dice, low: number, high: number) => low + (high - low) * dice();
const normal = (dice: Dice) =>
  Math.sqrt(-2 * Math.log(1 - dice())) * Math.cos(2 * Math.PI * dice());

/** One flat piece of the world: a corner, two edges, and what is printed on it. */
interface Sheet {
  corner: Vector;
  across: Vector;
  down: Vector;
  print: Picture;
}

const add = (a: Vector, b: Vector): Vector => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const minus = (a: Vector, b: Vector): Vector => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vector, b: Vector): Vector => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Spots of all sizes, with some labels and lines, like wood, walls and boxes. */
function print(dice: Dice, side: number): Picture {
  const picture = emptyPicture(side, side);
  const base = between(dice, 70, 180);
  picture.data.fill(base);
  for (let size = 2; size < side; size *= 2) {
    const cells = Math.ceil(side / size) + 2;
    const spots = Float32Array.from({ length: cells * cells }, () => dice() - 0.5);
    const strength = between(dice, 8, 34) * Math.min(1, size / 6);
    for (let y = 0; y < side; y++) {
      const j = Math.floor(y / size);
      const b = y / size - j;
      for (let x = 0; x < side; x++) {
        const i = Math.floor(x / size);
        const a = x / size - i;
        const at = j * cells + i;
        const spot =
          ((spots[at] as number) * (1 - a) + (spots[at + 1] as number) * a) * (1 - b) +
          ((spots[at + cells] as number) * (1 - a) + (spots[at + cells + 1] as number) * a) * b;
        picture.data[y * side + x] = (picture.data[y * side + x] as number) + strength * spot;
      }
    }
  }
  for (let n = Math.floor(between(dice, 1, 7)); n > 0; n--) {
    const [w, h] = [between(dice, 0.05, 0.4) * side, between(dice, 0.02, 0.2) * side];
    const [left, top] = [dice() * (side - w), dice() * (side - h)];
    const colour = between(dice, 10, 245);
    for (let y = Math.floor(top); y < top + h; y++) {
      for (let x = Math.floor(left); x < left + w; x++) picture.data[y * side + x] = colour;
    }
  }
  return picture;
}

/** A wall, a table, and three to six boxes on it. */
function room(dice: Dice): Sheet[] {
  const far = between(dice, 1.8, 3.4);
  const low = between(dice, 0.25, 0.45);
  const things: Vector[] = [];
  const sheets: Sheet[] = [
    { corner: [-3.4, -2.6, far], across: [6.8, 0, 0], down: [0, 4.6, 0], print: print(dice, 512) },
    {
      corner: [-2.4, low, far],
      across: [4.8, 0, 0],
      down: [0, 0.01, 0.4 - far],
      print: print(dice, 384),
    },
  ];
  for (let n = Math.floor(between(dice, 3, 7)); n > 0; n--) {
    const middle: Vector = [between(dice, -0.45, 0.45), low, between(dice, 0.75, 1.7)];
    const angle = dice() * Math.PI;
    const [w, d, h] = [between(dice, 0.1, 0.34), between(dice, 0.1, 0.3), between(dice, 0.1, 0.42)];
    const along: Vector = [Math.cos(angle) * w, 0, Math.sin(angle) * w];
    const deep: Vector = [-Math.sin(angle) * d, 0, Math.cos(angle) * d];
    const up: Vector = [0, -h, 0];
    things.push(add(middle, [0, -h / 2, 0]));
    const start = minus(middle, [(along[0] + deep[0]) / 2, 0, (along[2] + deep[2]) / 2]);
    const top = add(start, up);
    const side = () => print(dice, 128);
    const fall: Vector = [0, h, 0];
    sheets.push(
      { corner: top, across: along, down: fall, print: side() },
      { corner: add(top, deep), across: along, down: fall, print: side() },
      { corner: top, across: deep, down: fall, print: side() },
      { corner: add(top, along), across: deep, down: fall, print: side() },
      { corner: top, across: along, down: deep, print: side() },
    );
  }
  // Somebody who films a thing points the phone at it, more or less.
  const [x, y, z] = things[0] as Vector;
  const yaw = -Math.atan2(x, z) + 0.05 * normal(dice);
  const pitch = Math.atan2(y, Math.hypot(x, z)) + 0.05 * normal(dice);
  const aim = join(around([pitch, 0, 0]), around([0, yaw, 0]));
  return sheets.map(({ corner, across, down, print: printed }) => ({
    corner: turned(aim, corner),
    across: turned(aim, across),
    down: turned(aim, down),
    print: printed,
  }));
}

interface Pose {
  turn: Rotation;
  place: Vector;
}

/** The part of a line in which a sheet can be seen. All of it, if a corner is behind the camera. */
function reachOf(
  [o, u, v]: readonly [Vector, Vector, Vector],
  lens: number,
  line: number,
  { width, height }: Picture,
): [number, number] {
  let [left, right, top, bottom] = [width, 0, height, 0];
  for (const [i, j] of [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ] as const) {
    const z = o[2] + i * u[2] + j * v[2];
    if (z < 0.05) return [0, width];
    const x = ((o[0] + i * u[0] + j * v[0]) / z) * lens + width / 2;
    const y = ((o[1] + i * u[1] + j * v[1]) / z) * lens + height / 2;
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  if (line < top - 1 || line > bottom + 1) return [0, 0];
  return [Math.max(0, Math.floor(left)), Math.min(width, Math.ceil(right) + 1)];
}

/** What a camera sees. Every line of the picture has its own moment, as in a phone. */
function shoot(
  sheets: readonly Sheet[],
  poseAt: (line: number) => Pose,
  lens: number,
  sharp = 1,
): Picture {
  const [width, height] = [WIDTH * sharp, HEIGHT * sharp];
  const picture = emptyPicture(width, height);
  picture.data.fill(110);
  const near = new Float32Array(width);
  for (let y = 0; y < height; y++) {
    const { turn, place } = poseAt(y / height - 0.5);
    const back: Rotation = [
      [turn[0][0], turn[1][0], turn[2][0]],
      [turn[0][1], turn[1][1], turn[2][1]],
      [turn[0][2], turn[1][2], turn[2][2]],
    ];
    near.fill(0);
    const ray: Vector = [-width / 2 / lens, (y - height / 2) / lens, 1];
    for (const { corner, across, down, print } of sheets) {
      const o = turned(back, minus(corner, place));
      const u = turned(back, across);
      const v = turned(back, down);
      const [start, end] = reachOf([o, u, v], lens, y, picture);
      if (start >= end) continue;
      const [n, a, b] = [cross(u, v), cross(v, o), cross(o, u)];
      const deep = dot(o, n);
      const lead = [dot(ray, n), dot(ray, a), dot(ray, b)] as [number, number, number];
      const step = [n[0] / lens, a[0] / lens, b[0] / lens] as const;
      const side = print.width;
      for (let x = start; x < end; x++) {
        const w = lead[0] + step[0] * x;
        // One over the distance. The largest is the nearest.
        const close = w / deep;
        if (!(close > (near[x] as number)) || close > 20) continue;
        const s = (lead[1] + step[1] * x) / w;
        const t = (lead[2] + step[2] * x) / w;
        if (s < 0 || t < 0 || s >= 1 || t >= 1) continue;
        near[x] = close;
        const [px, py] = [s * (side - 1), t * (side - 1)];
        const [i, j] = [Math.floor(px), Math.floor(py)];
        const [c, d] = [px - i, py - j];
        const at = j * side + i;
        const { data } = print;
        picture.data[y * width + x] =
          ((data[at] as number) * (1 - c) + (data[at + 1] as number) * c) * (1 - d) +
          ((data[at + side] as number) * (1 - c) + (data[at + side + 1] as number) * c) * d;
      }
    }
  }
  return picture;
}

/** Yaw, pitch, roll, and the place. */
type Six = [number, number, number, number, number, number];

const smooth = (part: number) => {
  const t = Math.min(1, Math.max(0, part));
  return t * t * (3 - 2 * t);
};

/** Somebody who hears a move, needs a moment, and makes it, with hands that are never still. */
class Hand {
  readonly #dice: Dice;
  readonly #shakes: { size: number; speed: number; start: number }[][];
  readonly #parts: { from: number; time: number; by: Six }[] = [];

  constructor(dice: Dice) {
    this.#dice = dice;
    this.#shakes = [0.006, 0.006, 0.005, 0.004, 0.004, 0.004].map((size) =>
      [0.7, 1.9, 4.3, 7.1].map((speed) => ({
        size: (size * between(dice, 0.6, 1.4)) / Math.sqrt(speed),
        speed: speed * between(dice, 0.8, 1.2) * 2 * Math.PI,
        start: dice() * 6.3,
      })),
    );
  }

  /** `now` is in seconds, like all times here. */
  ask(move: Move, now: number) {
    const dice = this.#dice;
    const by: Six = [0, 0, 0, 0, 0, 0];
    const sign = ['turn-right', 'tilt-down', 'step-right', 'closer'].includes(move) ? 1 : -1;
    switch (kindOf(move)) {
      case 'turn':
        by[0] = sign * between(dice, 0.2, 0.42);
        break;
      case 'tilt':
        by[1] = -sign * between(dice, 0.17, 0.32);
        break;
      case 'step': {
        const far = between(dice, 0.14, 0.32);
        by[3] = sign * far;
        // People keep the thing in the picture, more or less.
        by[0] = -sign * far * between(dice, 0.1, 0.9);
        break;
      }
      default:
        by[5] = sign * between(dice, 0.12, 0.28);
    }
    const from = now + between(dice, 0.35, 0.9);
    this.#parts.push({ from, time: between(dice, 0.8, 1.5), by });
  }

  at(time: number): Six {
    return this.#shakes.map((waves, axis) => {
      let value = 0;
      for (const { size, speed, start } of waves) value += size * Math.sin(speed * time + start);
      for (const { from, time: takes, by } of this.#parts) {
        value += (by[axis] as number) * smooth((time - from) / takes);
      }
      return value;
    }) as Six;
  }
}

const poseOf = ([yaw, pitch, roll, x, y, z]: Six): Pose => ({
  turn: join(join(around([0, yaw, 0]), around([pitch, 0, 0])), around([0, 0, roll])),
  place: [x, y, z],
});

const flip = (r: Rotation): Rotation => [
  [r[0][0], r[1][0], r[2][0]],
  [r[0][1], r[1][1], r[2][1]],
  [r[0][2], r[1][2], r[2][2]],
];

/** A picture on a sheet that fills the view, as somebody would hold it to cheat. */
function screen({ width, height, data }: Picture): Sheet[] {
  const side = Math.max(512, height);
  const large = emptyPicture(side, side);
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const [px, py] = [(x / side) * (width - 1), (y / side) * (height - 1)];
      const [i, j] = [Math.floor(px), Math.floor(py)];
      const [c, d] = [px - i, py - j];
      const at = j * width + i;
      large.data[y * side + x] =
        ((data[at] as number) * (1 - c) + (data[at + 1] as number) * c) * (1 - d) +
        ((data[at + width] as number) * (1 - c) + (data[at + width + 1] as number) * c) * d;
    }
  }
  return [{ corner: [-0.9, -1.2, 0.55], across: [1.8, 0, 0], down: [0, 2.4, 0], print: large }];
}

/** Seconds that somebody has for a move. */
const MOVE = 2.8;

function movesOf(dice: Dice): Move[] {
  const moves: Move[] = [];
  while (moves.length < LENGTH) moves.push(nextMove(moves, dice));
  return moves;
}

/** A phone that does not exist, in the hand of somebody honest, or not. Times are in seconds. */
export class PretendPhone {
  readonly #trick: Trick;
  readonly #dice: Dice;
  readonly #sheets: Sheet[];
  readonly #lens: number;
  readonly #live: Hand;
  /** Who made the old film, for the tricks with one. */
  readonly #old: Hand;
  readonly #photo: Sheet[] | null;
  /** The sensor is never exact, and its clock is a little off. */
  readonly #drift: Vector;
  readonly #late: number;

  constructor(trick: Trick, seed: number) {
    const dice = diceOf(seed);
    this.#trick = trick;
    this.#dice = dice;
    this.#sheets = room(dice);
    this.#lens = between(dice, 0.95, 1.35) * WIDTH;
    this.#live = new Hand(dice);
    this.#old = new Hand(dice);
    for (const [i, move] of movesOf(dice).entries()) this.#old.ask(move, 0.4 + i * MOVE);
    const middle: Pose = { turn: STILL, place: [0, 0, 0] };
    this.#photo =
      trick === 'photo' ? screen(shoot(this.#sheets, () => middle, this.#lens * 3, 3)) : null;
    this.#drift = [0, 1, 2].map(() => 0.01 * normal(dice)) as unknown as Vector;
    this.#late = between(dice, -0.06, 0.06);
  }

  /** The person at the phone sees a move on the screen. */
  ask(move: Move, now: number) {
    this.#live.ask(move, now);
  }

  picture(time: number): Picture {
    const film = (hand: Hand, sheets: readonly Sheet[]) =>
      this.#grain(
        shoot(sheets, (line) => poseOf(hand.at(time + line * SHUTTER)), this.#lens),
        time,
      );
    switch (this.#trick) {
      case 'none':
        return film(this.#live, this.#sheets);
      case 'photo':
        return film(this.#live, this.#photo ?? []);
      case 'film-on-screen':
        return film(this.#live, screen(film(this.#old, this.#sheets)));
      default:
        return film(this.#old, this.#sheets);
    }
  }

  /** What the sensor says between two moments. */
  motion(from: number, to: number): Motion[] {
    const hand = this.#trick === 'old-everything' ? this.#old : this.#live;
    const values: Motion[] = [];
    for (let i = Math.ceil(from * SENSOR); i < to * SENSOR; i++) {
      const time = i / SENSOR;
      const change = join(
        flip(poseOf(hand.at(time)).turn),
        poseOf(hand.at(time + 1 / SENSOR)).turn,
      );
      const speed: Vector = [
        ((change[2][1] - change[1][2]) / 2) * SENSOR,
        ((change[0][2] - change[2][0]) / 2) * SENSOR,
        ((change[1][0] - change[0][1]) / 2) * SENSOR,
      ];
      const turn = speed.map(
        (one, axis) => one + (this.#drift[axis] as number) + 0.02 * normal(this.#dice),
      ) as unknown as Vector;
      values.push({ at: (time + this.#late) * 1000, turn });
    }
    return values;
  }

  /** Noise, and a brightness that is never quite the same. */
  #grain(picture: Picture, time: number): Picture {
    const bright = 1 + 0.015 * Math.sin(time * 3.1) + 0.006 * normal(this.#dice);
    for (let k = 0; k < picture.data.length; k++) {
      const noise = 6 * (this.#dice() + this.#dice() - 1);
      picture.data[k] = Math.min(255, Math.max(0, (picture.data[k] as number) * bright + noise));
    }
    return picture;
  }
}

/** A whole film, from the first move to the last. */
export function simulate(trick: Trick, seed: number): Film {
  const phone = new PretendPhone(trick, seed);
  const steps = movesOf(diceOf(seed + 5e5)).map((move, i): Step => {
    const now = 0.4 + i * MOVE;
    phone.ask(move, now);
    return { move, from: now * 1000, to: (now + MOVE) * 1000 };
  });
  const length = 0.7 + steps.length * MOVE;
  const frames = Array.from({ length: Math.floor(length * RATE) }, (_, i): Frame => {
    return { at: (i / RATE) * 1000, picture: phone.picture(i / RATE) };
  });
  return { steps, frames, motion: phone.motion(0, length) };
}
