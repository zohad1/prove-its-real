import { expect, it } from 'vitest';
import { kindOf, LENGTH, type Move, nextMove } from '../src/index.ts';
import { diceOf } from '../src/simulate.ts';

const film = (dice: () => number) => {
  const moves: Move[] = [];
  while (moves.length < LENGTH) moves.push(nextMove(moves, dice));
  return moves;
};

it('always asks for two steps, a turn, a tilt, and to go closer or back', () => {
  const dice = diceOf(1);
  for (let i = 0; i < 3000; i++) {
    const kinds = film(dice).map(kindOf);
    expect(kinds.filter((kind) => kind === 'step').length).toBeGreaterThanOrEqual(2);
    for (const kind of ['turn', 'tilt', 'near']) expect(kinds).toContain(kind);
  }
});

it('never asks twice for the same direction, so that the thing stays in the picture', () => {
  const dice = diceOf(3);
  for (let i = 0; i < 3000; i++) {
    const moves = film(dice);
    for (const kind of ['turn', 'tilt', 'step', 'near']) {
      const some = moves.filter((move) => kindOf(move) === kind);
      for (const [k, move] of some.entries()) expect(move).not.toBe(some[k - 1]);
    }
  }
});

it('rarely asks for the same moves again', () => {
  const dice = diceOf(2);
  const seen = new Set(Array.from({ length: 3000 }, () => film(dice).join(' ')));
  expect(seen.size).toBeGreaterThan(2000);
});

it('works with the smallest and the largest random number', () => {
  expect(film(() => 0)).toHaveLength(LENGTH);
  expect(film(() => 1 - 2 ** -32).every(Boolean)).toBe(true);
});
