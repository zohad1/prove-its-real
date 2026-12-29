import type { Move } from '@prove/witness';
import styles from './Arrow.module.css';

const TURNS: Partial<Record<Move, number>> = {
  'turn-right': 0,
  'tilt-down': 90,
  'turn-left': 180,
  'tilt-up': 270,
  'step-right': 0,
  'step-left': 180,
};

/** A large sign for a move. Turning is bent, walking is straight, and near and far change size. */
export function Arrow({ move }: { move: Move }) {
  const turn = TURNS[move] ?? 0;
  const near = move === 'closer' || move === 'back';
  const bent = move.startsWith('turn') || move.startsWith('tilt');
  return (
    <svg className={styles.arrow} viewBox="-60 -60 120 120" aria-hidden="true">
      {near ? (
        <g className={move === 'closer' ? styles.grow : styles.shrink}>
          <path d="M-40-18v-22h22M40-18v-22H18M-40 18v22h22M40 18v22H18" />
        </g>
      ) : (
        <g transform={`rotate(${turn})`}>
          <g className={bent ? styles.bend : styles.walk}>
            {bent ? (
              <path d="M-42 22C-34-20 10-30 38 4M40-22 39 5 13 1" />
            ) : (
              <path d="M-44 0h84M14-27 41 0 14 27" />
            )}
          </g>
        </g>
      )}
    </svg>
  );
}
