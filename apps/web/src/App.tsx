import { useEffect, useSyncExternalStore } from 'react';
import Ask from './features/ask/Ask.tsx';
import Check from './features/check/Check.tsx';
import FilmPage from './features/film/FilmPage.tsx';
import Try from './features/try/Try.tsx';
import { Top } from './parts/Top.tsx';

const listen = (change: () => void) => {
  addEventListener('hashchange', change);
  return () => removeEventListener('hashchange', change);
};

export default function App() {
  const route = useSyncExternalStore(listen, () => location.hash);
  // A new page starts at its top.
  useEffect(() => {
    scrollTo(0, 0);
  }, [route]);
  return (
    <>
      <Top route={route} />
      <main>
        {route.startsWith('#/film/') ? (
          <FilmPage key={route} code={route.slice('#/film/'.length)} />
        ) : route === '#/check' ? (
          <Check />
        ) : route === '#/try' ? (
          <Try />
        ) : (
          <Ask />
        )}
      </main>
    </>
  );
}
