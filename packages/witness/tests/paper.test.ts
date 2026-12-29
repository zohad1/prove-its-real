import { expect, it } from 'vitest';
import { fromPaper, toPaper } from '../src/index.ts';

const page = { jpeg: Uint8Array.of(255, 216, 255, 217), width: 100, height: 140 };
// With line ends and words that mean something in a PDF.
const proof = new TextEncoder().encode('\nendstream\nendobj\n\r\n>> stream');

it('hides a proof in a PDF and finds it again', () => {
  expect(fromPaper(toPaper(proof, page))).toEqual(proof);
});

it('writes the right place of every part, so that programs can open the PDF', () => {
  const text = new TextDecoder('latin1').decode(toPaper(proof, page));
  const table = text.slice(Number(/startxref\n(\d+)/.exec(text)?.[1]));
  expect(table.startsWith('xref\n0 7\n')).toBe(true);
  const places = [...table.matchAll(/^(\d{10}) 00000 n $/gm)].map((match) => Number(match[1]));
  expect(places).toHaveLength(6);
  for (const [i, place] of places.entries()) {
    expect(text.slice(place).startsWith(`${i + 1} 0 obj\n`)).toBe(true);
  }
});

it('finds nothing in other files', () => {
  const paper = toPaper(proof, page);
  expect(fromPaper(paper.slice(0, 100))).toBeNull();
  expect(fromPaper(new TextEncoder().encode('%PDF-1.7 something else'))).toBeNull();
  expect(fromPaper(new Uint8Array())).toBeNull();
});
