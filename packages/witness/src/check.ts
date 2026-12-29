import { kindOf, type Move } from './moves.ts';
import { type Picture, pyramid } from './picture.ts';
import { offPlane } from './plane.ts';
import { corners, type Pair, track } from './track.ts';
import { around, join, STILL, shiftOf, type Vector } from './turn.ts';

export interface Frame {
  /** Milliseconds, on the same clock as the motion. */
  at: number;
  picture: Picture;
}

/** One value of the motion sensor: how fast the camera turns, in radians a second. */
export interface Motion {
  at: number;
  turn: Vector;
}

/** One request, and when it was on the screen. */
export interface Step {
  move: Move;
  from: number;
  to: number;
}

export interface Film {
  frames: readonly Frame[];
  motion: readonly Motion[];
  steps: readonly Step[];
}

export interface Findings {
  /** Difference between the movement in the picture and in the sensor. 0 is none, 1 is no relation. */
  mismatch: number;
  /**
   * Share of points that do not move like a flat thing while somebody steps aside. Null if there was
   * too little to see.
   */
  depth: number | null;
  /** The longest time without a picture, in milliseconds. */
  gap: number;
  /** For each step, whether the move was made. */
  done: boolean[];
}

interface Flow {
  /** Middle of the time between the two pictures. */
  at: number;
  span: number;
  x: number;
  y: number;
  /** How much larger things became, as a logarithm. */
  growth: number;
}

const median = (values: readonly number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? (sorted[Math.floor(sorted.length / 2)] as number) : 0;
};
const quantile = (values: readonly number[], part: number) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length ? (sorted[Math.floor(part * (sorted.length - 1))] as number) : 0;
};

/** How much the picture grew: how far the points are from their middle, before and after. */
function growthOf(pairs: readonly Pair[]): number {
  const count = pairs.length;
  const mean = { ax: 0, ay: 0, bx: 0, by: 0 };
  for (const { from, to } of pairs) {
    mean.ax += from.x / count;
    mean.ay += from.y / count;
    mean.bx += to.x / count;
    mean.by += to.y / count;
  }
  let [same, all] = [0, 0];
  for (const { from, to } of pairs) {
    const [ax, ay] = [from.x - mean.ax, from.y - mean.ay];
    same += ax * (to.x - mean.bx) + ay * (to.y - mean.by);
    all += ax * ax + ay * ay;
  }
  return all > 0 && same > 0 ? Math.log(same / all) : 0;
}

/** Repeats itself, so that the same film always gets the same answer. */
function dice(seed: number) {
  let state = seed;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}

/** Pictures over which a point is followed to see depth. A little less than a second. */
const FAR = 9;
/** With fewer points than this, a few wrong ones look like depth. */
const POINTS = 30;
/** A point has to move so far to say something, and to be so far from its place on a flat thing. */
const MOVED = 0.033;
const OFF = 0.014;
/** After such a way, it is time to look, before the points leave the picture. */
const FAST = 0.12;

type Levels = readonly Picture[][];

/** How the picture moves from one frame to the next. */
function flowsOf(frames: readonly Frame[], levels: Levels): Flow[] {
  return frames.slice(1).map((next, i) => {
    const now = frames[i] as Frame;
    const points = corners(now.picture);
    const pairs = track(levels[i] as Picture[], levels[i + 1] as Picture[], points);
    return {
      at: (now.at + next.at) / 2,
      span: next.at - now.at,
      x: median(pairs.map(({ from, to }) => to.x - from.x)),
      y: median(pairs.map(({ from, to }) => to.y - from.y)),
      growth: pairs.length > 7 ? growthOf(pairs) : 0,
    };
  });
}

const movedBy = (pairs: readonly Pair[]) =>
  median(pairs.map(({ from, to }) => Math.hypot(to.x - from.x, to.y - from.y)));

/** Follows points over some pictures, until they have moved far enough, or are about to leave. */
function followFrom(levels: Levels, first: number, last: number, width: number): Pair[] {
  const start = corners((levels[first] as Picture[])[0] as Picture);
  let pairs: Pair[] = start.map((from) => ({ from, to: from }));
  for (let i = first; i < Math.min(first + FAR, last); i++) {
    const origin = new Map(pairs.map(({ from, to }) => [to, from]));
    pairs = track(levels[i] as Picture[], levels[i + 1] as Picture[], [...origin.keys()]).map(
      ({ from, to }) => ({ from: origin.get(from) as Pair['from'], to }),
    );
    if (pairs.length < POINTS || movedBy(pairs) > FAST * width) break;
  }
  return pairs;
}

/**
 * When somebody steps aside, near things move further than far ones. On a photo or a screen all
 * points move like one flat thing. Other movements show much less of it, so they are not used.
 */
function depthOf(film: Film, levels: Levels, width: number): number | null {
  const random = dice(11);
  const steps: number[] = [];
  for (const { move, from, to } of film.steps) {
    if (kindOf(move) !== 'step') continue;
    const shares: number[] = [];
    const first = film.frames.findIndex(({ at }) => at >= from);
    const last = film.frames.findLastIndex(({ at }) => at <= to);
    for (let i = first; i + 3 < last; i += 3) {
      const pairs = followFrom(levels, i, last, width);
      if (pairs.length >= POINTS && movedBy(pairs) > MOVED * width) {
        shares.push(offPlane(pairs, OFF * width, random));
      }
    }
    if (shares.length >= 2) steps.push(quantile(shares, 0.8));
  }
  // The average, because by chance one step can look deep on a photo, but hardly all of them.
  return steps.length ? steps.reduce((all, one) => all + one, 0) / steps.length : null;
}

interface Shift {
  x: number;
  y: number;
}

/** Where the sensor says that the middle of the picture went, between two moments. */
function shiftBetween(motion: readonly Motion[], from: number, to: number): Shift {
  let all = STILL;
  let [low, high] = [0, motion.length];
  while (low < high) {
    const middle = (low + high) >> 1;
    if ((motion[middle] as Motion).at < from) low = middle + 1;
    else high = middle;
  }
  for (let i = Math.max(0, low - 1); i + 1 < motion.length; i++) {
    const [a, b] = [motion[i] as Motion, motion[i + 1] as Motion];
    if (a.at >= to) break;
    const [start, end] = [Math.max(a.at, from), Math.min(b.at, to)];
    if (end <= start) continue;
    const time = (end - start) / 1000;
    all = join(all, around(a.turn.map((speed) => speed * time) as unknown as Vector));
  }
  return shiftOf(all);
}

/** Focal length of the cameras in phones, in parts of the width of an upright picture. */
const LENS = { least: 0.75, usual: 1.1, most: 1.9 };
/** The clocks of camera and sensor differ by up to this, in milliseconds. */
const LATE = 200;
/** Pictures that are compared together. The noise of a single one is too large. */
const WINDOW = 3;

interface Fit {
  mismatch: number;
  lens: number;
  late: number;
  /** A sensor that lies still also says a little. This much, for each millisecond. */
  drift: Shift;
}

/** Finds the lens, the delay and the drift with which the sensor explains the picture best. */
function fit(
  flows: readonly Flow[],
  motion: readonly Motion[],
  width: number,
  counts: (at: number) => boolean,
): Fit {
  const usual = LENS.usual * width;
  let best: Fit = { mismatch: 1, lens: usual, late: 0, drift: { x: 0, y: 0 } };
  const windows = flows.slice(0, 1 - WINDOW).map((_, i) => {
    const some = flows.slice(i, i + WINDOW);
    const sum = (of: (flow: Flow) => number) => some.reduce((all, flow) => all + of(flow), 0);
    const span = sum((flow) => flow.span);
    const from = (some[0] as Flow).at - (some[0] as Flow).span / 2;
    return { from, span, x: sum(({ x }) => x), y: sum(({ y }) => y) };
  });
  for (let late = -LATE; late <= LATE; late += 25) {
    const pairs = windows.map(({ from, span, x, y }) => {
      const sensor = shiftBetween(motion, from + late, from + span + late);
      return { at: from + span / 2, span, x, y, sensor };
    });
    // Most of the time the phone is nearly still. What the sensor says too much then is its error.
    const drift = {
      x: median(pairs.map(({ span, x, sensor }) => (sensor.x - x / usual) / span)),
      y: median(pairs.map(({ span, y, sensor }) => (sensor.y - y / usual) / span)),
    };
    const moving = pairs
      .filter(({ at }) => counts(at))
      .map(({ span, x, y, sensor }) => ({
        x,
        y,
        sx: sensor.x - drift.x * span,
        sy: sensor.y - drift.y * span,
      }))
      .filter(({ sx, sy }) => Math.hypot(sx, sy) * usual > width / 40);
    if (moving.length < 6) continue;
    let [same, all] = [0, 0];
    for (const { x, y, sx, sy } of moving) {
      same += x * sx + y * sy;
      all += sx * sx + sy * sy;
    }
    const lens = Math.min(LENS.most * width, Math.max(LENS.least * width, same / all));
    const mismatch = median(
      moving.map(
        ({ x, y, sx, sy }) =>
          Math.hypot(x - lens * sx, y - lens * sy) / (lens * Math.hypot(sx, sy)),
      ),
    );
    if (mismatch < best.mismatch) best = { mismatch, lens, late, drift };
  }
  return best;
}

/** How far each move has to go to count: in radians, in parts of the width, and as a logarithm. */
const LEAST = { turn: 0.1, step: 0.05, near: 0.06 };

function wasDone(
  step: Step,
  flows: readonly Flow[],
  film: Film,
  { lens, late, drift }: Fit,
  width: number,
) {
  const within = flows.filter(({ at }) => at >= step.from && at <= step.to);
  const raw = shiftBetween(film.motion, step.from + late, step.to + late);
  const time = step.to - step.from;
  const sensor = { x: raw.x - drift.x * time, y: raw.y - drift.y * time };
  const sum = (of: (flow: Flow) => number) => within.reduce((all, flow) => all + of(flow), 0);
  switch (step.move) {
    // When the camera turns to the left, the picture goes to the right.
    case 'turn-left':
      return sensor.x > LEAST.turn;
    case 'turn-right':
      return sensor.x < -LEAST.turn;
    case 'tilt-up':
      return sensor.y > LEAST.turn;
    case 'tilt-down':
      return sensor.y < -LEAST.turn;
    case 'closer':
      return sum(({ growth }) => growth) > LEAST.near;
    case 'back':
      return sum(({ growth }) => growth) < -LEAST.near;
    default: {
      // What is left after the turning is taken away comes from the step.
      const left = (sum(({ x }) => x) - lens * sensor.x) / width;
      return step.move === 'step-left' ? left > LEAST.step : left < -LEAST.step;
    }
  }
}

export function examine(film: Film): Findings {
  const width = film.frames[0]?.picture.width ?? 180;
  const levels = film.frames.map(({ picture }) => pyramid(picture));
  const flows = flowsOf(film.frames, levels);
  // While someone steps aside, the picture moves by more than the turning. So only the turns count.
  const turning = film.steps.filter(({ move }) => ['turn', 'tilt'].includes(kindOf(move)));
  const best = fit(flows, film.motion, width, (at) =>
    turning.some(({ from, to }) => at >= from && at <= to),
  );
  return {
    mismatch: best.mismatch,
    depth: depthOf(film, levels, width),
    gap: Math.max(0, ...flows.map(({ span }) => span)),
    done: film.steps.map((step) => wasDone(step, flows, film, best, width)),
  };
}
