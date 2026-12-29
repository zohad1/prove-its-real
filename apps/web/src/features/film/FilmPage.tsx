import { LENGTH } from '@prove/witness';
import { openPhone, type Trouble } from '../../lib/camera.ts';
import { requestFrom } from '../../lib/link.ts';
import { tell, warmUp } from '../../lib/tell.ts';
import { Slip, shortNumber, Written } from '../../parts/Slip.tsx';
import styles from './FilmPage.module.css';
import { Send } from './Send.tsx';
import { useFilm } from './useFilm.ts';
import { Viewfinder } from './Viewfinder.tsx';

const TROUBLES: Record<Trouble, { title: string; text: string }> = {
  'no-camera': {
    title: 'There is no camera here.',
    text: 'Open this link on a phone. If you are on one, open it in Chrome or Safari, and not inside another app.',
  },
  refused: {
    title: 'The camera is not allowed.',
    text: 'Allow the camera and the motion sensor for this website in the settings of your browser. Then try again.',
  },
  'no-motion': {
    title: 'This device does not feel movement.',
    text: 'The check needs a motion sensor, as phones have one. Open this link on a phone, in Chrome or Safari.',
  },
  sideways: {
    title: 'Hold the phone upright.',
    text: 'Turn it so that it is taller than it is wide, and try again.',
  },
};

/** For the person who was asked for a film. They may never have heard of this website. */
export default function FilmPage({ code }: { code: string }) {
  const request = requestFrom(code);
  const { state, start, reset } = useFilm(tell);
  if (!request) {
    return (
      <section className={styles.page}>
        <h1>This link is not complete.</h1>
        <p>Ask for it again, and open all of it.</p>
      </section>
    );
  }
  const film = () => {
    warmUp();
    void start(request, openPhone);
  };

  if (state.step === 'filming') return <Viewfinder {...state} onStop={reset} />;
  if (state.step === 'checking') {
    return (
      <section className={styles.page} role="status">
        <h1>One moment.</h1>
        <p>Your phone looks through the film.</p>
      </section>
    );
  }
  if (state.step === 'done') return <Send {...state} onAgain={film} />;

  const trouble = state.step === 'failed' && state.trouble ? TROUBLES[state.trouble] : null;
  return (
    <div className={styles.columns}>
      <section className={styles.page}>
        <h1 dir="auto">Show {request.from} that it is real.</h1>
        <p>
          Film it once, live, for half a minute. Your phone tells you {LENGTH} small moves, one
          after the other.
        </p>
        {state.step === 'failed' && (
          <div role="alert" className={styles.trouble}>
            <strong>{trouble?.title ?? 'The film stopped.'}</strong>{' '}
            {trouble?.text ?? state.message}
          </div>
        )}
        <button type="button" className="button" onClick={film} disabled={state.step === 'opening'}>
          {state.step === 'opening' ? 'Opening the camera' : 'Start filming'}
        </button>
        <p className={styles.small}>
          The film stays on your phone until you send it. There is no sound in it, and no location.
        </p>
      </section>
      <Slip copy="pink" number={shortNumber(request.id)}>
        <h2>Please film this</h2>
        <dl className={styles.list}>
          <Written label="The thing">{request.what}</Written>
          <Written label="Asked by">{request.from}</Written>
          {request.word && <Written label="On paper">{request.word}</Written>}
        </dl>
        <ul className={styles.tips}>
          {request.word && (
            <li>
              Write <b>{request.word}</b> on paper, and put it next to the thing.
            </li>
          )}
          <li>Stand about one big step away, with other things around it.</li>
          <li>Switch on the light. Hold the phone upright.</li>
        </ul>
      </Slip>
    </div>
  );
}
