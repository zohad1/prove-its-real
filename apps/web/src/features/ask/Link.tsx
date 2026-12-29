import type { Request } from '@prove/witness';
import { useState } from 'react';
import { linkTo } from '../../lib/link.ts';
import { Slip, shortNumber, Written } from '../../parts/Slip.tsx';
import styles from './Ask.module.css';

/** The request as a slip, with the ways to send it. */
export function Link({ request, onNew }: { request: Request; onNew: () => void }) {
  const [copied, setCopied] = useState(false);
  const link = linkTo(request);
  const message = `Please film this for me, live: ${request.what}. It takes half a minute: ${link}`;
  const copy = async () => {
    await navigator.clipboard.writeText(link).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };
  return (
    <Slip copy="pink" number={shortNumber(request.id)}>
      <div className={styles.form}>
        <h2>Send this link to them</h2>
        <dl className={styles.list}>
          <Written label="The thing">{request.what}</Written>
          <Written label="Asked by">{request.from}</Written>
          {request.word && <Written label="On paper">{request.word}</Written>}
        </dl>
        <label>
          The link
          <input readOnly value={link} onFocus={({ target }) => target.select()} />
        </label>
        <div className={styles.actions}>
          <a
            className="button dark"
            href={`https://wa.me/?text=${encodeURIComponent(message)}`}
            target="_blank"
            rel="noreferrer"
          >
            Send in WhatsApp
          </a>
          <button type="button" className="button quiet" onClick={copy}>
            {copied ? 'Copied' : 'Copy the link'}
          </button>
        </div>
        <p>
          They send you a PDF file. Open it with <a href="#/check">Check a film</a>.
        </p>
        <button type="button" className={styles.remove} onClick={onNew}>
          Ask for something else
        </button>
      </div>
    </Slip>
  );
}
