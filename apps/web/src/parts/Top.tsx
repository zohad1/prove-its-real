import styles from './Top.module.css';

const PAGES = [
  ['#/', 'Ask for a film'],
  ['#/check', 'Check a film'],
  ['#/try', 'Try it here'],
] as const;

export function Top({ route }: { route: string }) {
  // Somebody who was asked for a film only needs that one page.
  const filming = route.startsWith('#/film/');
  return (
    <header className={styles.top}>
      <a className={styles.name} href="#/">
        Prove It's Real
      </a>
      {!filming && (
        <nav aria-label="Pages">
          {PAGES.map(([to, name]) => (
            <a key={to} href={to} aria-current={(route || '#/') === to ? 'page' : undefined}>
              {name}
            </a>
          ))}
        </nav>
      )}
    </header>
  );
}
