import type { Proof } from '@prove/witness';
import { packProof, toPaper, unpackPart } from '@prove/witness';
import { dateOf } from './words.ts';

const [WIDTH, HEIGHT] = [1240, 1754];
const EDGE = 90;

/** Writes text in lines that fit, and returns the height below them. */
function write(pen: CanvasRenderingContext2D, text: string, top: number, height: number, most = 3) {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const longer = line ? `${line} ${word}` : word;
    if (line && pen.measureText(longer).width > WIDTH - 2 * EDGE) {
      lines.push(line);
      line = word;
    } else line = longer;
  }
  lines.push(line);
  for (const [i, one] of lines.slice(0, most).entries()) {
    pen.fillText(one, EDGE, top + i * height, WIDTH - 2 * EDGE);
  }
  return top + Math.min(most, lines.length) * height;
}

/** One sheet that everybody can open: what was asked for, and one picture from each move. */
export async function paperOf(proof: Proof): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const pen = canvas.getContext('2d');
  if (!pen) throw new Error('This browser cannot draw.');
  await document.fonts.ready;
  const { what, from, at } = proof.request;
  pen.fillStyle = '#fff';
  pen.fillRect(0, 0, WIDTH, HEIGHT);
  pen.fillStyle = '#222a78';
  pen.font = '700 62px "Besley Variable", serif';
  pen.fillText("Prove It's Real", EDGE, 140);
  pen.font = '44px Kalam, cursive';
  let top = write(pen, what, 225, 58);
  pen.font = '28px "Instrument Sans Variable", sans-serif';
  top = write(pen, `Asked by ${from} on ${dateOf(at)}`, top + 8, 40);

  const gap = 24;
  const width = (WIDTH - 2 * EDGE - 2 * gap) / 3;
  const height = (width * 4) / 3;
  for (const [i, bytes] of proof.parts.entries()) {
    const largest = unpackPart(bytes).frames.at(-1);
    if (!largest) continue;
    const image = await createImageBitmap(new Blob([largest.jpeg], { type: 'image/jpeg' }));
    const x = EDGE + (i % 3) * (width + gap);
    pen.drawImage(image, x, top + 10 + Math.floor(i / 3) * (height + gap), width, height);
    image.close();
  }
  top += 2 * (height + gap) + 70;
  pen.font = '700 34px "Instrument Sans Variable", sans-serif';
  top = write(pen, 'These pictures prove nothing yet.', top, 46);
  pen.font = '30px "Instrument Sans Variable", sans-serif';
  write(
    pen,
    `The whole film is inside this file. Open ${location.host}/#/check and choose this file to check it.`,
    top,
    42,
  );

  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.82));
  if (!blob) throw new Error('This browser cannot draw.');
  const jpeg = new Uint8Array(await blob.arrayBuffer());
  const paper = toPaper(packProof(proof), { jpeg, width: WIDTH, height: HEIGHT });
  return new Blob([paper], { type: 'application/pdf' });
}
