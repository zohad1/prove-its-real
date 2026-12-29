import type { Findings } from './check.ts';

export type Mark = 'good' | 'unclear' | 'bad';

/**
 * Limits between good, unclear and bad. `npm run measure` shows what real and faked films reach.
 * They are apart on purpose: when it is not clear, the answer is "ask again", and not a guess.
 */
export const LIMITS = {
  mismatch: { good: 0.25, bad: 0.5 },
  depth: { good: 0.2, bad: 0.12 },
  /** Moves that were not made. */
  missed: { good: 1, bad: 3 },
};

const mark = (value: number, { good, bad }: { good: number; bad: number }): Mark => {
  const up = good > bad;
  if (up ? value >= good : value <= good) return 'good';
  return (up ? value <= bad : value >= bad) ? 'bad' : 'unclear';
};

export interface Marks {
  motion: Mark;
  depth: Mark;
  moves: Mark;
}

export const marksOf = ({ mismatch, depth, done }: Findings): Marks => ({
  motion: mark(mismatch, LIMITS.mismatch),
  depth: mark(depth, LIMITS.depth),
  moves: mark(done.filter((one) => !one).length, LIMITS.missed),
});

/** The worst mark decides. */
export function verdictOf(marks: Readonly<Record<string, Mark>>): Mark {
  const all = Object.values(marks);
  if (all.includes('bad')) return 'bad';
  return all.includes('unclear') ? 'unclear' : 'good';
}
