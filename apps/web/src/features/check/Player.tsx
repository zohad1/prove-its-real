import type { Part } from '@prove/witness';
import { useEffect, useMemo, useState } from 'react';
import { MOVES } from '../../lib/words.ts';
import styles from './Player.module.css';

/** Plays the pictures of the film, and says which move was asked for at each moment. */
export function Player({ parts }: { parts: readonly Part[] }) {
  const [at, setAt] = useState(0);
  const [plays, setPlays] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [addresses, setAddresses] = useState<string[]>([]);
  const frames = useMemo(
    () => parts.flatMap(({ move, frames }) => frames.map((frame) => ({ ...frame, move }))),
    [parts],
  );

  useEffect(() => {
    const all = frames.map(({ jpeg }) =>
      URL.createObjectURL(new Blob([jpeg], { type: 'image/jpeg' })),
    );
    setAddresses(all);
    return () => all.forEach(URL.revokeObjectURL);
  }, [frames]);

  useEffect(() => {
    if (!plays) return;
    const next = (at + 1) % frames.length;
    const pause = next ? (frames[next]?.at ?? 0) - (frames[at]?.at ?? 0) : 1200;
    const timer = setTimeout(() => setAt(next), Math.min(1200, Math.max(20, pause)));
    return () => clearTimeout(timer);
  }, [at, plays, frames]);

  const frame = frames[at];
  if (!frame) return null;
  return (
    <figure className={styles.player}>
      {addresses[at] && <img src={addresses[at]} alt="The film" />}
      <figcaption>
        <button type="button" onClick={() => setPlays(!plays)}>
          {plays ? 'Pause' : 'Play'}
        </button>
        <input
          type="range"
          aria-label="Place in the film"
          min={0}
          max={frames.length - 1}
          value={at}
          onChange={({ target }) => {
            setPlays(false);
            setAt(target.valueAsNumber);
          }}
        />
        <span>{MOVES[frame.move].say}</span>
      </figcaption>
    </figure>
  );
}
