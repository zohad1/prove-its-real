import { describe, expect, it } from 'vitest';
import { examine, marksOf, verdictOf } from '../src/index.ts';
import { simulate, type Trick } from '../src/simulate.ts';

const judge = (trick: Trick, seed: number) => {
  const marks = marksOf(examine(simulate(trick, seed)));
  return { ...marks, verdict: verdictOf({ ...marks }) };
};

// `npm run measure` does this with many more films.
describe('made-up films', { timeout: 60_000 }, () => {
  it('accepts a real thing', () => {
    expect(judge('none', 3).verdict).toBe('good');
  });

  it('never accepts a photo, and calls most of them flat', () => {
    const marks = [9, 10, 13].map((seed) => judge('photo', seed));
    expect(marks.map(({ verdict }) => verdict)).not.toContain('good');
    expect(marks.filter(({ depth }) => depth === 'bad').length).toBeGreaterThanOrEqual(2);
  });

  it('sees that an old film does not move with the phone', () => {
    expect(judge('old-film', 3)).toMatchObject({ motion: 'bad', verdict: 'bad' });
  });

  it('sees that an old film shows other moves, even with its own sensor values', () => {
    expect(judge('old-everything', 3)).toMatchObject({ motion: 'good', moves: 'bad' });
  });
});

it('says that it is unclear, instead of guessing', () => {
  expect(verdictOf({ a: 'good', b: 'unclear' })).toBe('unclear');
  expect(verdictOf({ a: 'bad', b: 'unclear' })).toBe('bad');
  expect(marksOf({ mismatch: 0.4, depth: null, gap: 900, done: [true, false, false] })).toEqual({
    motion: 'unclear',
    depth: 'unclear',
    moves: 'unclear',
    whole: 'unclear',
  });
});

it('does not accept an empty film', () => {
  const marks = marksOf(examine({ frames: [], motion: [], steps: [] }));
  expect(verdictOf({ ...marks })).toBe('bad');
});
