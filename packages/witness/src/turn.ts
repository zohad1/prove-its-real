/** A direction or a speed of turning. x goes to the right of the picture, y down, z into it. */
export type Vector = readonly [number, number, number];
/** Three rows. */
export type Rotation = readonly [Vector, Vector, Vector];

export const STILL: Rotation = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const flip = ([a, b, c]: Rotation): Rotation => [
  [a[0], b[0], c[0]],
  [a[1], b[1], c[1]],
  [a[2], b[2], c[2]],
];

export function join(a: Rotation, b: Rotation): Rotation {
  const columns = flip(b);
  return a.map((row) => columns.map((column) => dot(row, column))) as unknown as Rotation;
}

export const turned = (by: Rotation, direction: Vector): Vector =>
  by.map((row) => dot(row, direction)) as unknown as Vector;

/** Turning around an axis, by its length in radians. After Rodrigues. */
export function around(axis: Vector): Rotation {
  const angle = Math.hypot(...axis);
  if (angle < 1e-9) return STILL;
  const [x, y, z] = axis.map((one) => one / angle) as unknown as Vector;
  const [s, c] = [Math.sin(angle), Math.cos(angle)];
  const r = 1 - c;
  return [
    [c + x * x * r, x * y * r - z * s, x * z * r + y * s],
    [y * x * r + z * s, c + y * y * r, y * z * r - x * s],
    [z * x * r - y * s, z * y * r + x * s, c + z * z * r],
  ];
}

/** Where the middle of the picture goes when the camera turns, in parts of the focal length. */
export function shiftOf(by: Rotation): { x: number; y: number } {
  const [x, y, z] = turned(flip(by), [0, 0, 1]);
  return { x: x / z, y: y / z };
}
