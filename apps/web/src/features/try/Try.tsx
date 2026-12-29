import type { Request } from '@prove/witness';
import type { Trick } from '@prove/witness/simulate';
import { useState } from 'react';
import { openPretend } from '../../lib/pretend.ts';
import { Verdict } from '../check/Verdict.tsx';
import { useFilm } from '../film/useFilm.ts';
import { Viewfinder } from '../film/Viewfinder.tsx';
import styles from './Try.module.css';

const PEOPLE: { trick: Trick; name: string; text: string }[] = [
  { trick: 'none', name: 'Somebody honest', text: 'Films real boxes on a real table.' },
  { trick: 'photo', name: 'Somebody with a photo', text: 'Holds a printed picture to the camera.' },
  {
    trick: 'old-film',
    name: 'Somebody with an old film',
    text: 'Feeds it in as the camera, and moves the phone as asked.',
  },
  {
    trick: 'old-everything',
    name: 'Somebody very clever',
    text: 'Feeds in an old film together with its own old sensor values.',
  },
];

const request = (what: string): Request => ({
  id: crypto.randomUUID(),
  what,
  from: 'You',
  word: '',
  at: Date.now(),
});

/** The whole way, for people without a phone at hand. Only the room and the hand are made up. */
export default function Try() {
  const { state, start, reset } = useFilm();
  const [who, setWho] = useState<(typeof PEOPLE)[number] | null>(null);

  const film = (person: (typeof PEOPLE)[number]) => {
    setWho(person);
    const seed = 1 + Math.floor(Math.random() * 1e6);
    void start(request('Some boxes on a table'), () => openPretend(person.trick, seed));
  };

  if (state.step === 'filming') return <Viewfinder {...state} onStop={reset} />;
  if (state.step === 'checking' || state.step === 'opening') {
    return (
      <section className={styles.page} role="status">
        <h1>Checking the film.</h1>
        <p>Point by point, picture by picture.</p>
      </section>
    );
  }
  if (state.step === 'done') {
    return (
      <>
        <h1 className={styles.result}>{who?.name}</h1>
        <Verdict request={state.proof.request} report={state.report} />
        <button type="button" className={`button ${styles.again}`} onClick={reset}>
          Try somebody else
        </button>
      </>
    );
  }
  return (
    <section className={styles.page}>
      <h1>Who holds the phone?</h1>
      <p>
        The room, the hand and the sensor are made up. The moves come from the real server, and the
        check is the same one that a real film gets. It takes half a minute.
      </p>
      {state.step === 'failed' && (
        <p role="alert" className={styles.problem}>
          {state.message}
        </p>
      )}
      <ul className={styles.people}>
        {PEOPLE.map((person) => (
          <li key={person.trick}>
            <button type="button" onClick={() => film(person)}>
              <strong>{person.name}</strong>
              <span>{person.text}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
