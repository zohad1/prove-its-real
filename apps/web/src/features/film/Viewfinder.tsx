import { LENGTH, type Move } from '@prove/witness';
import { useEffect, useRef } from 'react';
import type { Eye } from '../../lib/eye.ts';
import { MOVES } from '../../lib/words.ts';
import { Arrow } from '../../parts/Arrow.tsx';
import styles from './Viewfinder.module.css';

interface Props {
  eye: Eye;
  move: Move | null;
  number: number;
  onStop: () => void;
}

/** What the camera sees, and what to do now. */
export function Viewfinder({ eye, move, number, onStop }: Props) {
  const place = useRef<HTMLDivElement>(null);
  useEffect(() => {
    place.current?.append(eye.view);
    return () => eye.view.remove();
  }, [eye]);
  return (
    <section className={styles.finder} aria-label="Filming">
      <div className={styles.view} ref={place} />
      {move && (
        <div className={styles.sign} key={number}>
          <Arrow move={move} />
        </div>
      )}
      <div className={styles.words}>
        <p className={styles.say} role="status">
          {move ? MOVES[move].say : 'Hold still'}
        </p>
        <p>{move ? MOVES[move].how : 'The first move comes in a moment.'}</p>
        <ol className={styles.dots} aria-label={`Move ${number + 1} of ${LENGTH}`}>
          {Array.from({ length: LENGTH }, (_, i) => (
            <li key={i} className={i < number ? styles.past : i === number ? styles.now : ''} />
          ))}
        </ol>
      </div>
      <button type="button" className={styles.stop} onClick={onStop}>
        Stop
      </button>
    </section>
  );
}
