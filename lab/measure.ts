/**
 * Makes real and faked films, checks all of them, and prints how they were judged.
 *
 *     npm run measure           8 films of each kind, about two minutes
 *     npm run measure -- 40     more films
 *     npm run measure -- 40 100 more films, of other rooms
 */
import { isMainThread, parentPort, Worker } from 'node:worker_threads';
import { examine, type Findings, marksOf, verdictOf } from '../packages/witness/src/index.ts';
import { simulate, type Trick } from '../packages/witness/src/simulate.ts';

const TRICKS: Record<Trick, string> = {
  none: 'A real thing, filmed live',
  photo: 'A photo in front of the camera',
  'film-on-screen': 'An old film on a screen in front of the camera',
  'old-film': 'An old film instead of the camera',
  'old-everything': 'An old film with its own sensor values',
};
const FILMS = Number(process.argv[2] ?? 8);
const FIRST = Number(process.argv[3] ?? 1);
const WORKERS = 8;
type Job = { trick: Trick; seed: number };
type Row = Job & { findings: Findings; time: number };

function report(rows: readonly Row[]) {
  const spread = (values: number[]) => {
    const sorted = values.sort((a, b) => a - b);
    const at = (part: number) => sorted[Math.round(part * (sorted.length - 1))]?.toFixed(2);
    return `${at(0)} / ${at(0.5)} / ${at(1)}`;
  };
  console.log(
    '| Film | Looks live | Unclear | Does not fit | Mismatch, least / middle / most | Depth | Moves made |',
  );
  console.log('| --- | --- | --- | --- | --- | --- | --- |');
  for (const [trick, name] of Object.entries(TRICKS)) {
    const mine = rows.filter((row) => row.trick === trick).map(({ findings }) => findings);
    const verdicts = mine.map((findings) => verdictOf({ ...marksOf(findings) }));
    const count = (verdict: string) => verdicts.filter((one) => one === verdict).length;
    console.log(
      `| ${name} | ${count('good')} | ${count('unclear')} | ${count('bad')} | ${spread(mine.map(({ mismatch }) => mismatch))} | ${spread(mine.flatMap(({ depth }) => depth ?? []))} | ${spread(mine.map(({ done }) => done.filter(Boolean).length))} |`,
    );
  }
}

if (isMainThread) {
  const jobs = Array.from({ length: FILMS }, (_, i) => i + FIRST).flatMap((seed) =>
    (Object.keys(TRICKS) as Trick[]).map((trick) => ({ trick, seed })),
  );
  const rows: Row[] = [];
  const work = Array.from(
    { length: WORKERS },
    () =>
      new Promise<void>((done, fail) => {
        const worker = new Worker(new URL(import.meta.url));
        const next = () => {
          const job = jobs.shift();
          if (job) worker.postMessage(job);
          else worker.terminate().then(() => done(), fail);
        };
        worker.on('message', (row: Row) => {
          rows.push(row);
          if (process.stderr.isTTY) process.stderr.write(`\r${rows.length} films`);
          next();
        });
        worker.on('error', fail);
        next();
      }),
  );
  await Promise.all(work);
  report(rows);
} else {
  parentPort?.on('message', ({ trick, seed }: Job) => {
    const film = simulate(trick, seed);
    const start = performance.now();
    const findings = examine(film);
    parentPort?.postMessage({
      trick,
      seed,
      findings,
      time: performance.now() - start,
    } satisfies Row);
  });
}
