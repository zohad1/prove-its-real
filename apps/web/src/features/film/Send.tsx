import type { Proof } from '@prove/witness';
import { verdictOf } from '@prove/witness';
import { useEffect, useState } from 'react';
import type { Report } from '../../lib/examine.ts';
import { paperOf } from '../../lib/page.ts';
import styles from './FilmPage.module.css';

interface Props {
  proof: Proof;
  report: Report;
  onAgain: () => void;
}

/** The film is ready. It goes the way that the person chooses, and not through a server. */
export function Send({ proof, report, onAgain }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [link, setLink] = useState('');
  useEffect(() => {
    let address = '';
    let gone = false;
    void paperOf(proof).then((paper) => {
      if (gone) return;
      address = URL.createObjectURL(paper);
      setLink(address);
      setFile(new File([paper], 'live-film.pdf', { type: 'application/pdf' }));
    });
    return () => {
      gone = true;
      URL.revokeObjectURL(address);
    };
  }, [proof]);
  const { from } = proof.request;
  const fine = 'marks' in report && verdictOf({ ...report.marks }) === 'good';
  const canShare = file && navigator.canShare?.({ files: [file] });

  return (
    <section className={styles.page}>
      <h1 dir="auto">
        {fine ? `Now send it to ${from}.` : 'The check is not sure about this film.'}
      </h1>
      <p>
        {fine
          ? 'The film is in one PDF file. Send it as a document in WhatsApp, or by e-mail.'
          : 'Film it again, with more light, more things around it, and larger moves. You can also send it as it is.'}
      </p>
      <div className={styles.actions}>
        {!fine && (
          <button type="button" className="button" onClick={onAgain}>
            Film it again
          </button>
        )}
        {canShare && (
          <button
            type="button"
            className={`button ${fine ? '' : 'quiet'}`}
            onClick={() => void navigator.share({ files: [file] }).catch(() => undefined)}
          >
            Send the film
          </button>
        )}
        {link && (
          <a
            className={`button ${fine && !canShare ? '' : 'quiet'}`}
            href={link}
            download="live-film.pdf"
          >
            Save the film
          </a>
        )}
      </div>
      {file && (
        <p className={styles.small}>
          {(file.size / 1e6).toFixed(1)} MB. {from} opens it with this website, which then checks
          it.
        </p>
      )}
    </section>
  );
}
