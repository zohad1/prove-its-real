import { fromPaper, type Proof, unpackProof } from '@prove/witness';
import { useState } from 'react';
import { asked } from '../../lib/asked.ts';
import { examineProof, type Report } from '../../lib/examine.ts';
import styles from './Check.module.css';
import { Verdict } from './Verdict.tsx';

type State =
  | { step: 'empty'; problem?: string }
  | { step: 'checking' }
  | { step: 'done'; proof: Proof; report: Report };

/** A film of half a minute has about 5 MB. */
const MOST = 60e6;

export default function Check() {
  const [state, setState] = useState<State>({ step: 'empty' });
  const [over, setOver] = useState(false);

  const open = async (file: File | undefined) => {
    if (!file) return;
    setState({ step: 'checking' });
    const paper = file.size < MOST ? new Uint8Array(await file.arrayBuffer()) : null;
    const bytes = paper && fromPaper(paper);
    const proof = bytes && unpackProof(bytes);
    if (!proof) {
      const problem = `There is no film from this website in "${file.name}". Choose the PDF file that you got, and not a photo or a copy of it.`;
      return setState({ step: 'empty', problem });
    }
    try {
      setState({ step: 'done', proof, report: await examineProof(proof) });
    } catch (error) {
      setState({ step: 'empty', problem: (error as Error).message });
    }
  };

  if (state.step === 'done') {
    const { proof, report } = state;
    return (
      <>
        <h1 className="hidden">Result of the check</h1>
        <Verdict
          request={proof.request}
          report={report}
          mine={asked().some(({ id }) => id === proof.request.id)}
        />
        <button
          type="button"
          className={`button quiet ${styles.again}`}
          onClick={() => setState({ step: 'empty' })}
        >
          Check another film
        </button>
      </>
    );
  }
  return (
    <section className={styles.page}>
      <h1>Check the film you got.</h1>
      <p>Choose the PDF file. It is checked on this device and is not uploaded.</p>
      <label
        className={`${styles.drop} ${over ? styles.over : ''}`}
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          void open(event.dataTransfer.files[0]);
        }}
      >
        <span className="button" aria-hidden="true">
          {state.step === 'checking' ? 'Checking the film' : 'Choose the file'}
        </span>
        <span aria-hidden="true">or drop it here</span>
        <input
          type="file"
          className="hidden"
          aria-label="Choose the file"
          accept="application/pdf,.pdf"
          disabled={state.step === 'checking'}
          onChange={({ target }) => void open(target.files?.[0])}
        />
      </label>
      {state.step === 'empty' && state.problem && (
        <p role="alert" className={styles.problem}>
          {state.problem}
        </p>
      )}
      <p>
        No film yet? <a href="#/">Ask for one</a>, or <a href="#/try">try the check here</a>.
      </p>
    </section>
  );
}
