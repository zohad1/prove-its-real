import type { Picture } from './picture.ts';

export interface Point {
  x: number;
  y: number;
}

/** Half of the window around a point, without the middle. */
const REACH = 6;
const ROUNDS = 8;

/**
 * Points that can be found again: where the picture changes in both directions. `apart` keeps them
 * from standing in one heap.
 */
export function corners({ width, height, data }: Picture, most = 100, apart = 9): Point[] {
  const edge = REACH + 3;
  const at = (x: number, y: number) => data[y * width + x] as number;
  const found: { x: number; y: number; strength: number }[] = [];
  const cell = apart;
  for (let top = edge; top + cell <= height - edge; top += cell) {
    for (let left = edge; left + cell <= width - edge; left += cell) {
      let best = { x: 0, y: 0, strength: 0 };
      for (let y = top; y < top + cell; y += 2) {
        for (let x = left; x < left + cell; x += 2) {
          let [xx, yy, xy] = [0, 0, 0];
          for (let j = -2; j <= 2; j++) {
            for (let i = -2; i <= 2; i++) {
              const gx = at(x + i + 1, y + j) - at(x + i - 1, y + j);
              const gy = at(x + i, y + j + 1) - at(x + i, y + j - 1);
              xx += gx * gx;
              yy += gy * gy;
              xy += gx * gy;
            }
          }
          const strength = (xx + yy - Math.sqrt((xx - yy) ** 2 + 4 * xy * xy)) / 2;
          if (strength > best.strength) best = { x, y, strength };
        }
      }
      if (best.strength > 0) found.push(best);
    }
  }
  found.sort((a, b) => b.strength - a.strength);
  const limit = (found[0]?.strength ?? 0) * 0.01;
  return found.filter(({ strength }) => strength > limit).slice(0, most);
}

const SIDE = 2 * REACH + 1;
/** The window with one more pixel on each side, for the slopes. */
const WIDE = SIDE + 2;
const wide = new Float32Array(WIDE * WIDE);
const patch = new Float32Array(SIDE * SIDE);
const slopeX = new Float32Array(SIDE * SIDE);
const slopeY = new Float32Array(SIDE * SIDE);

/** Moves one point at one size of the picture, after Lucas and Kanade. False if it is lost. */
function settle(from: Picture, to: Picture, point: Point, guess: Point): boolean {
  const { width, height, data } = from;
  const inside = (x: number, y: number) =>
    x >= REACH + 1 && y >= REACH + 1 && x < width - REACH - 2 && y < height - REACH - 2;
  if (!inside(point.x, point.y)) return false;

  const left = Math.floor(point.x);
  const top = Math.floor(point.y);
  const [a, b] = [point.x - left, point.y - top];
  const [v0, v1, v2, v3] = [(1 - a) * (1 - b), a * (1 - b), (1 - a) * b, a * b];
  for (let j = 0, k = 0; j < WIDE; j++) {
    let i = (top + j - REACH - 1) * width + left - REACH - 1;
    for (let n = 0; n < WIDE; n++, k++, i++) {
      wide[k] =
        v0 * (data[i] as number) +
        v1 * (data[i + 1] as number) +
        v2 * (data[i + width] as number) +
        v3 * (data[i + width + 1] as number);
    }
  }
  let [xx, yy, xy] = [0, 0, 0];
  for (let j = 0, k = 0; j < SIDE; j++) {
    let i = (j + 1) * WIDE + 1;
    for (let n = 0; n < SIDE; n++, k++, i++) {
      patch[k] = wide[i] as number;
      const gx = ((wide[i + 1] as number) - (wide[i - 1] as number)) / 2;
      const gy = ((wide[i + WIDE] as number) - (wide[i - WIDE] as number)) / 2;
      slopeX[k] = gx;
      slopeY[k] = gy;
      xx += gx * gx;
      yy += gy * gy;
      xy += gx * gy;
    }
  }
  const size = xx * yy - xy * xy;
  if (size < 1e-3 * (xx + yy) ** 2 || size < 1) return false;

  const other = to.data;
  for (let round = 0; round < ROUNDS; round++) {
    if (!inside(guess.x, guess.y)) return false;
    const x0 = Math.floor(guess.x);
    const y0 = Math.floor(guess.y);
    const [c, d] = [guess.x - x0, guess.y - y0];
    const [w0, w1, w2, w3] = [(1 - c) * (1 - d), c * (1 - d), (1 - c) * d, c * d];
    let [ex, ey] = [0, 0];
    for (let j = 0, k = 0; j < SIDE; j++) {
      let i = (y0 + j - REACH) * width + x0 - REACH;
      for (let n = 0; n < SIDE; n++, k++, i++) {
        const now =
          w0 * (other[i] as number) +
          w1 * (other[i + 1] as number) +
          w2 * (other[i + width] as number) +
          w3 * (other[i + width + 1] as number);
        const error = (patch[k] as number) - now;
        ex += error * (slopeX[k] as number);
        ey += error * (slopeY[k] as number);
      }
    }
    const dx = (yy * ex - xy * ey) / size;
    const dy = (xx * ey - xy * ex) / size;
    guess.x += dx;
    guess.y += dy;
    if (dx * dx + dy * dy < 0.0009) break;
  }
  return inside(guess.x, guess.y);
}

function follow(from: readonly Picture[], to: readonly Picture[], point: Point): Point | null {
  const top = from.length - 1;
  const guess = { x: point.x / 2 ** top, y: point.y / 2 ** top };
  for (let level = top; level >= 0; level--) {
    const scale = 2 ** level;
    const kept = settle(
      from[level] as Picture,
      to[level] as Picture,
      { x: point.x / scale, y: point.y / scale },
      guess,
    );
    // A point near the edge can be too close to it in the small picture. The large one decides.
    if (!kept && level === 0) return null;
    if (level > 0) {
      guess.x *= 2;
      guess.y *= 2;
    }
  }
  return guess;
}

export interface Pair {
  from: Point;
  to: Point;
}

/** Finds points of one picture in another one. A point counts only if the way back ends where it began. */
export function track(
  from: readonly Picture[],
  to: readonly Picture[],
  points: readonly Point[],
): Pair[] {
  const pairs: Pair[] = [];
  for (const point of points) {
    const there = follow(from, to, point);
    const back = there && follow(to, from, there);
    if (back && Math.hypot(back.x - point.x, back.y - point.y) < 0.5) {
      pairs.push({ from: point, to: there });
    }
  }
  return pairs;
}
