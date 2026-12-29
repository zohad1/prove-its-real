import type { Mark, Move, SealProblem } from '@prove/witness';
import type { Report } from './examine.ts';

export const MOVES: Record<Move, { say: string; how: string }> = {
  'turn-left': { say: 'Turn the phone left', how: 'Stay where you are and look to the left.' },
  'turn-right': { say: 'Turn the phone right', how: 'Stay where you are and look to the right.' },
  'tilt-up': { say: 'Tilt the phone up', how: 'Stay where you are and look higher.' },
  'tilt-down': { say: 'Tilt the phone down', how: 'Stay where you are and look lower.' },
  'step-left': { say: 'Step to the left', how: 'Walk one small step and keep the thing in view.' },
  'step-right': {
    say: 'Step to the right',
    how: 'Walk one small step and keep the thing in view.',
  },
  closer: { say: 'Go closer', how: 'Walk one small step towards it.' },
  back: { say: 'Go back', how: 'Walk one small step away from it.' },
};

export const VERDICTS: Record<Mark, { stamp: string; title: string; next: string }> = {
  good: {
    stamp: 'Looks live',
    title: 'It looks like a live film.',
    next: 'Now look at the film yourself. Is it the right thing, and is it in the condition you were told?',
  },
  unclear: {
    stamp: 'Not sure',
    title: 'The check is not sure.',
    next: 'This can happen to honest people. Ask for a second film before you pay anything.',
  },
  bad: {
    stamp: 'Does not fit',
    title: 'This does not fit a live film.',
    next: 'Do not pay. Ask for a new film, or go and see the thing yourself.',
  },
};

const SEALS: Record<SealProblem, string> = {
  signature: 'The file was not signed by this website, or it was changed.',
  request: 'The film was made for another request.',
  changed: 'Pictures were changed after they were filmed.',
  moves: 'The film is not complete, or it shows other moves than the ones we asked for.',
  time: 'The film does not take as long as it took to make it.',
};

export interface Line {
  mark: Mark;
  title: string;
  text: string;
}

const pickBy = (mark: Mark, texts: Record<Mark, string>) => texts[mark];

/** What was checked, in words for people. */
export function linesOf(report: Report): Line[] {
  if ('problem' in report) {
    return [{ mark: 'bad', title: 'The seal', text: SEALS[report.problem] }];
  }
  const { marks, findings } = report;
  const made = findings.done.filter(Boolean).length;
  const lines: Line[] = [
    {
      mark: 'good',
      title: 'The seal',
      text: 'Nothing was changed after filming. The moves were given out one by one, while the camera was on.',
    },
    {
      mark: marks.motion,
      title: 'The camera and the phone moved together',
      text: pickBy(marks.motion, {
        good: 'Whenever the phone turned, the picture turned with it.',
        unclear: 'The picture and the motion sensor fit only roughly.',
        bad: 'The phone moved, but the picture moved differently. An old film does that.',
      }),
    },
    {
      mark: marks.depth,
      title: 'The scene is deep, not flat',
      text: pickBy(marks.depth, {
        good: 'On the side steps, near things moved further than far ones.',
        unclear: 'There was too little to see on the side steps.',
        bad: 'Everything moved like one flat sheet. A photo or a screen does that.',
      }),
    },
    {
      mark: marks.moves,
      title: 'The moves were made',
      text: `${made} of ${findings.done.length} moves can be seen in the film.`,
    },
  ];
  if (marks.whole !== 'good') {
    lines.push({
      mark: marks.whole,
      title: 'The film has a hole',
      text: `For ${(findings.gap / 1000).toFixed(1)} seconds there is no picture. Slow phones do that.`,
    });
  }
  return lines;
}

const DATE = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
export const dateOf = (at: number) => DATE.format(at);

const STEPS = [
  [86_400_000, 'day'],
  [3_600_000, 'hour'],
  [60_000, 'minute'],
] as const;

/** "3 minutes", or "less than a minute". */
export function timeOf(time: number): string {
  for (const [size, name] of STEPS) {
    const count = Math.floor(time / size);
    if (count >= 1) return `${count} ${name}${count > 1 ? 's' : ''}`;
  }
  return 'less than a minute';
}
