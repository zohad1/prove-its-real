import {
  checkSeal,
  examine,
  type Findings,
  type Frame,
  marksOf,
  type Part,
  type Proof,
  type SealProblem,
  type Ticket,
  toGrey,
} from '@prove/witness';

/** Checks a proof. It takes some seconds, so it does not run in the page itself. */
export type Report =
  | { problem: SealProblem }
  | { ticket: Ticket; parts: Part[]; findings: Findings; marks: ReturnType<typeof marksOf> };

const [WIDTH, HEIGHT] = [180, 240];
const pen = new OffscreenCanvas(WIDTH, HEIGHT).getContext('2d', { willReadFrequently: true });

async function toFrame({ at, jpeg }: Part['frames'][number]): Promise<Frame> {
  const image = await createImageBitmap(new Blob([jpeg], { type: 'image/jpeg' }));
  if (!pen) throw new Error('This browser cannot read pictures.');
  pen.imageSmoothingQuality = 'high';
  pen.drawImage(image, 0, 0, WIDTH, HEIGHT);
  image.close();
  return { at, picture: toGrey(pen.getImageData(0, 0, WIDTH, HEIGHT).data, WIDTH, HEIGHT) };
}

addEventListener(
  'message',
  async ({ data: { proof, key } }: MessageEvent<{ proof: Proof; key: CryptoKey }>) => {
    try {
      const seal = await checkSeal(proof, key);
      if ('problem' in seal) return postMessage({ problem: seal.problem } satisfies Report);
      const { ticket, parts } = seal;
      const frames: Frame[] = [];
      for (const part of parts) for (const one of part.frames) frames.push(await toFrame(one));
      const findings = examine({
        frames,
        motion: parts.flatMap(({ motion }) => motion),
        steps: parts,
      });
      postMessage({ ticket, parts, findings, marks: marksOf(findings) } satisfies Report);
    } catch {
      // Pictures that are none. The seal is right, so somebody has sealed nonsense.
      postMessage({ problem: 'changed' } satisfies Report);
    }
  },
);
