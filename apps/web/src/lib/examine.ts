import type { Proof } from '@prove/witness';
import type { Report } from './examine.worker.ts';
import { serverKey } from './server.ts';

export type { Report };

export async function examineProof(proof: Proof): Promise<Report> {
  const key = await serverKey();
  const worker = new Worker(new URL('./examine.worker.ts', import.meta.url), { type: 'module' });
  try {
    return await new Promise<Report>((done, fail) => {
      worker.onmessage = ({ data }: MessageEvent<Report>) => done(data);
      worker.onerror = () => fail(new Error('This browser cannot check the film.'));
      worker.postMessage({ proof, key });
    });
  } finally {
    worker.terminate();
  }
}
