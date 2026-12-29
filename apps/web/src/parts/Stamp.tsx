import type { Mark } from '@prove/witness';
import { VERDICTS } from '../lib/words.ts';
import styles from './Stamp.module.css';

/** The verdict, as a rubber stamp. */
export const Stamp = ({ mark }: { mark: Mark }) => (
  <span className={`${styles.stamp} ${styles[mark]}`}>{VERDICTS[mark].stamp}</span>
);
