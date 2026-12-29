import type { Pair, Point } from './track.ts';

type Matrix = readonly number[];

/** The change of view of a flat thing between four pairs of points, or null if they are on a line. */
function viewOf(pairs: readonly Pair[]): Matrix | null {
  const rows = pairs.flatMap(({ from: { x, y }, to: { x: u, y: v } }) => [
    [x, y, 1, 0, 0, 0, -u * x, -u * y, u],
    [0, 0, 0, x, y, 1, -v * x, -v * y, v],
  ]);
  for (let i = 0; i < 8; i++) {
    let best = i;
    for (let j = i + 1; j < 8; j++) {
      if (Math.abs(rows[j]?.[i] as number) > Math.abs(rows[best]?.[i] as number)) best = j;
    }
    const row = rows[best] as number[];
    rows[best] = rows[i] as number[];
    rows[i] = row;
    const lead = row[i] as number;
    if (Math.abs(lead) < 1e-9) return null;
    for (let k = i; k < 9; k++) row[k] = (row[k] as number) / lead;
    for (let j = 0; j < 8; j++) {
      const other = rows[j] as number[];
      const part = other[i] as number;
      if (j === i || part === 0) continue;
      for (let k = i; k < 9; k++) other[k] = (other[k] as number) - part * (row[k] as number);
    }
  }
  return [...rows.map((row) => row[8] as number), 1];
}

function miss(view: Matrix, { from: { x, y }, to }: Pair): number {
  const [a, b, c, d, e, f, g, h] = view as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const w = g * x + h * y + 1;
  return Math.hypot((a * x + b * y + c) / w - to.x, (d * x + e * y + f) / w - to.y);
}

/** Middle of the pixel numbers, so that the sums above stay small. */
const shift = ({ x, y }: Point, by: Point) => ({ x: (x - by.x) / 100, y: (y - by.y) / 100 });

/**
 * The share of points that do not move like one flat thing. A photo or a screen in front of the
 * camera gives nearly none, however it is held. `limit` is in pixels.
 */
export function offPlane(pairs: readonly Pair[], limit: number, random: () => number): number {
  if (pairs.length < 12) return 0;
  const middle = { x: 90, y: 120 };
  const small = pairs.map(({ from, to }) => ({ from: shift(from, middle), to: shift(to, middle) }));
  const near = limit / 100;
  let most = 0;
  for (let round = 0; round < 160; round++) {
    const four = Array.from(
      { length: 4 },
      () => small[Math.floor(random() * small.length)] as Pair,
    );
    const view = viewOf(four);
    if (!view) continue;
    let fitting = 0;
    for (const pair of small) if (miss(view, pair) < near) fitting += 1;
    if (fitting > most) most = fitting;
  }
  return 1 - most / pairs.length;
}
