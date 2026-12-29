import type { Request } from '@prove/witness';
import { type FormEvent, useState } from 'react';
import { asked, forget, remember } from '../../lib/asked.ts';
import { newRequest } from '../../lib/link.ts';
import { dateOf } from '../../lib/words.ts';
import { Slip, shortNumber } from '../../parts/Slip.tsx';
import styles from './Ask.module.css';
import { Link } from './Link.tsx';

export default function Ask() {
  const [request, setRequest] = useState<Request | null>(null);
  const [before, setBefore] = useState(asked);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const made = newRequest(
      String(form.get('what')),
      String(form.get('from')),
      form.get('word') !== null,
    );
    remember(made);
    setBefore(asked());
    setRequest(made);
  };

  return (
    <>
      <div className={styles.columns}>
        <section className={styles.words}>
          <h1>See it live before you pay for it.</h1>
          <p>
            A photo of a phone, a flat or a used car can be old, stolen or made by AI. Send this
            link instead. They film the thing now, and make moves that nobody could know before.
          </p>
          <p>
            <a href="#/try">Watch it catch a fake</a>
          </p>
        </section>
        {request ? (
          <Link request={request} onNew={() => setRequest(null)} />
        ) : (
          <Slip number="1000">
            <form className={styles.form} onSubmit={submit}>
              <h2>Ask for a live film</h2>
              <label>
                What should they film?
                <input
                  name="what"
                  required
                  maxLength={200}
                  autoComplete="off"
                  placeholder="The green bicycle, with its chain"
                  dir="auto"
                />
              </label>
              <label>
                Your name
                <input name="from" required maxLength={40} autoComplete="given-name" dir="auto" />
              </label>
              <label className={styles.tick}>
                <input name="word" type="checkbox" defaultChecked />
                <span>
                  They also write two words on paper and put it next to the thing. The words are
                  chosen now, so they cannot be in an old film.
                </span>
              </label>
              <button type="submit" className="button dark">
                Make the link
              </button>
            </form>
          </Slip>
        )}
      </div>

      <section className={styles.how} aria-labelledby="how">
        <h2 id="how">What the check looks at</h2>
        <dl>
          <div>
            <dt>Does the picture move with the phone?</dt>
            <dd>The motion sensor knows how the phone turned. An old film moves differently.</dd>
          </div>
          <div>
            <dt>Is there depth?</dt>
            <dd>
              On a side step, near things move further than far ones. On a photo, nothing does.
            </dd>
          </div>
          <div>
            <dt>Were the moves made?</dt>
            <dd>Each move is chosen only when the one before it is filmed. Nobody can prepare.</dd>
          </div>
        </dl>
        <p>
          The film goes from their phone to yours. This website never gets it. It only signs when
          each part was filmed. A very skilled cheat with special equipment could still fool the
          check, so for a lot of money, go there yourself.
        </p>
      </section>

      {before.length > 0 && (
        <section className={styles.before} aria-labelledby="before">
          <h2 id="before">Your requests on this device</h2>
          <ul>
            {before.map((one) => (
              <li key={one.id}>
                <button
                  type="button"
                  className={styles.old}
                  onClick={() => {
                    setRequest(one);
                    scrollTo(0, 0);
                  }}
                >
                  <span className={styles.number}>No. {shortNumber(one.id)}</span>
                  <span dir="auto">{one.what}</span>
                  <span>{dateOf(one.at)}</span>
                </button>
                <button
                  type="button"
                  className={styles.remove}
                  onClick={() => {
                    forget(one.id);
                    setBefore(asked());
                    if (request?.id === one.id) setRequest(null);
                  }}
                >
                  Remove<span className="hidden"> {one.what}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
