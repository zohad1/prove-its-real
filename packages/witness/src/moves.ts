/** What a person can be asked to do with the phone while filming. */
export const MOVES = [
  'turn-left',
  'turn-right',
  'tilt-up',
  'tilt-down',
  'step-left',
  'step-right',
  'closer',
  'back',
] as const;
export type Move = (typeof MOVES)[number];

export type Kind = 'turn' | 'tilt' | 'step' | 'near';

const KINDS: Record<Move, Kind> = {
  'turn-left': 'turn',
  'turn-right': 'turn',
  'tilt-up': 'tilt',
  'tilt-down': 'tilt',
  'step-left': 'step',
  'step-right': 'step',
  closer: 'near',
  back: 'near',
};
export const kindOf = (move: Move): Kind => KINDS[move];

/** Turning shows that the picture belongs to the sensor. Steps show that the thing has depth. */
const NEEDED: readonly Kind[] = ['turn', 'tilt', 'step', 'step', 'near'];
export const LENGTH = NEEDED.length + 1;

/**
 * The next move, given those that were asked before. Nobody can prepare for it, because it is
 * chosen only when the move before it has been filmed. `random` gives numbers from 0 to 1.
 */
export function nextMove(before: readonly Move[], random: () => number): Move {
  const missing = [...NEEDED];
  for (const move of before) {
    const at = missing.indexOf(kindOf(move));
    if (at >= 0) missing.splice(at, 1);
  }
  const last = before.at(-1);
  // Twice to the left, and the thing is not in the picture any more.
  const again = (move: Move) => before.findLast((one) => kindOf(one) === kindOf(move)) === move;
  const free = LENGTH - before.length > missing.length;
  const fitting = MOVES.filter((move) => {
    // Two moves of one kind after each other are hard to tell apart, for people and in the film.
    if ((last && kindOf(move) === kindOf(last)) || again(move)) return false;
    return free || missing.includes(kindOf(move));
  });
  const choice = fitting.length
    ? fitting
    : MOVES.filter((move) => missing.includes(kindOf(move)) && !again(move));
  return choice[Math.floor(random() * choice.length)] as Move;
}
