import type { ReactNode } from 'react';
import styles from './Slip.module.css';

interface Props {
  copy?: 'white' | 'pink';
  /** The red number that is printed on each slip. */
  number?: string;
  children: ReactNode;
}

/** One sheet of a receipt book. */
export function Slip({ copy = 'white', number, children }: Props) {
  return (
    <div className={`${styles.slip} ${styles[copy]} on-paper`}>
      {number && (
        <span className={styles.number} aria-hidden="true">
          No. {number}
        </span>
      )}
      {children}
    </div>
  );
}

/** A number for people, made from the long one. */
export const shortNumber = (id: string) =>
  String([...id].reduce((all, one) => (all * 31 + one.charCodeAt(0)) % 9000, 7) + 1000);

/** One printed line of a slip, with what somebody wrote on it. */
export function Written({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.written}>
      <dt>{label}</dt>
      <dd dir="auto">{children}</dd>
    </div>
  );
}
