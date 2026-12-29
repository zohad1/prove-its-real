/**
 * Puts a proof into a PDF. Everybody can open it and see the pictures, every app can send it, and
 * no app makes it smaller, as they do with films and photos. The proof itself is inside, untouched.
 */
type Bytes = Uint8Array<ArrayBuffer>;

const START = '%PDF-1.4\n1 0 obj\n<</Type/EmbeddedFile/Subtype/application#2Fits-real/Length ';
const encode = (text: string) => new TextEncoder().encode(text);

export function toPaper(proof: Bytes, page: { jpeg: Bytes; width: number; height: number }): Bytes {
  const pieces: Uint8Array[] = [];
  const places: number[] = [];
  let size = 0;
  const add = (piece: string | Uint8Array) => {
    const bytes = typeof piece === 'string' ? encode(piece) : piece;
    pieces.push(bytes);
    size += bytes.length;
  };
  const begin = () => {
    places.push(size);
    add(`${places.length} 0 obj\n`);
  };

  places.push(9);
  add(`${START}${proof.length}>>\nstream\n`);
  add(proof);
  add('\nendstream\nendobj\n');
  begin();
  add(
    '<</Type/Catalog/Pages 3 0 R/Names<</EmbeddedFiles<</Names[(proof)<</Type/Filespec/F(proof)/EF<</F 1 0 R>>>>]>>>>>>\nendobj\n',
  );
  begin();
  add('<</Type/Pages/Kids[4 0 R]/Count 1>>\nendobj\n');
  begin();
  // The page is as wide as A4, in points.
  const [w, h] = [595, Math.round((595 * page.height) / page.width)];
  add(
    `<</Type/Page/Parent 3 0 R/MediaBox[0 0 ${w} ${h}]/Contents 5 0 R/Resources<</XObject<</P 6 0 R>>>>>>\nendobj\n`,
  );
  begin();
  const drawing = `${w} 0 0 ${h} 0 0 cm /P Do`;
  add(`<</Length ${drawing.length}>>\nstream\n${drawing}\nendstream\nendobj\n`);
  begin();
  add(
    `<</Type/XObject/Subtype/Image/Width ${page.width}/Height ${page.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${page.jpeg.length}>>\nstream\n`,
  );
  add(page.jpeg);
  add('\nendstream\nendobj\n');

  const table = size;
  const lines = places.map((place) => `${String(place).padStart(10, '0')} 00000 n \n`);
  add(`xref\n0 ${places.length + 1}\n0000000000 65535 f \n${lines.join('')}`);
  add(`trailer\n<</Size ${places.length + 1}/Root 2 0 R>>\nstartxref\n${table}\n%%EOF\n`);

  const paper = new Uint8Array(size);
  let place = 0;
  for (const piece of pieces) {
    paper.set(piece, place);
    place += piece.length;
  }
  return paper;
}

/** The proof in a PDF, or null if there is none. */
export function fromPaper(paper: Bytes): Bytes | null {
  const head = new TextDecoder('latin1').decode(paper.subarray(0, START.length + 40));
  if (!head.startsWith(START)) return null;
  const [, length = '', gap = ''] = /^(\d{1,9})(>>\nstream\n)/.exec(head.slice(START.length)) ?? [];
  const start = START.length + length.length + gap.length;
  const end = start + Number(length);
  return length && end <= paper.length ? paper.slice(start, end) : null;
}
