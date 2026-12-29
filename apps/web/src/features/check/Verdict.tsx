import { type Mark, type Request, verdictOf } from '@prove/witness';
import type { Report } from '../../lib/examine.ts';
import { dateOf, linesOf, timeOf, VERDICTS } from '../../lib/words.ts';
import { Slip, shortNumber, Written } from '../../parts/Slip.tsx';
import { Stamp } from '../../parts/Stamp.tsx';
import { Player } from './Player.tsx';
import styles from './Verdict.module.css';

const SIGNS: Record<Mark, string> = { good: '✓', unclear: '?', bad: '✕' };
const NAMES: Record<Mark, string> = { good: 'Good', unclear: 'Not sure', bad: 'Bad' };

interface Props {
  request: Request;
  report: Report;
  /** False if the request is not from this device. */
  mine?: boolean;
}

/** What the check found, with the film, because the last word has a person. */
export function Verdict({ request, report, mine = true }: Props) {
  const mark = 'marks' in report ? verdictOf({ ...report.marks }) : 'bad';
  const { title, next } = VERDICTS[mark];
  const film = 'ticket' in report ? report : null;
  const at = film?.ticket.prints.at(-1)?.at;
  return (
    <div className={styles.verdict}>
      <Slip number={shortNumber(request.id)}>
        <div className={styles.head} role="status">
          <Stamp mark={mark} />
          <h2>{title}</h2>
          <p>{next}</p>
        </div>
        <ul className={styles.lines}>
          {linesOf(report).map((line) => (
            <li key={line.title} className={styles[line.mark]}>
              <span className={styles.sign} aria-hidden="true">
                {SIGNS[line.mark]}
              </span>
              <div>
                <h3>
                  {line.title}
                  <span className="hidden">: {NAMES[line.mark]}</span>
                </h3>
                <p>{line.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </Slip>
      <div className={styles.side}>
        {film && <Player parts={film.parts} />}
        <Slip copy="pink">
          <h2>What was asked</h2>
          <dl className={styles.list}>
            <Written label="The thing">{request.what}</Written>
            <Written label="Asked by">{request.from}</Written>
            {request.word && <Written label="On paper">{request.word}</Written>}
            {at && (
              <Written label="Filmed">
                {dateOf(at)}
                {at > request.at && `, ${timeOf(at - request.at)} after the request`}
              </Written>
            )}
          </dl>
          {request.word && (
            <p>
              Can you see <b>{request.word}</b> on paper in the film? Only you can check that.
            </p>
          )}
          {!mine && (
            <p className={styles.warning}>
              This request was not made on this device. If you did not ask for exactly this film,
              somebody may have sent you a film that was made for somebody else.
            </p>
          )}
        </Slip>
      </div>
    </div>
  );
}
