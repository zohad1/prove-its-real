import type { Move, Proof, Request } from '@prove/witness';
import { useEffect, useRef, useState } from 'react';
import { EyeError, type Trouble } from '../../lib/camera.ts';
import { examineProof, type Report } from '../../lib/examine.ts';
import type { Eye } from '../../lib/eye.ts';
import { record } from '../../lib/record.ts';

export type Filming =
  | { step: 'ready' }
  | { step: 'opening' }
  | { step: 'filming'; eye: Eye; move: Move | null; number: number }
  | { step: 'checking' }
  | { step: 'done'; proof: Proof; report: Report }
  | { step: 'failed'; trouble: Trouble | null; message: string };

/** Films with a camera, real or pretend, and checks the film right away. */
export function useFilm(onMove?: (move: Move) => void) {
  const [state, setState] = useState<Filming>({ step: 'ready' });
  const running = useRef<AbortController>(null);
  useEffect(() => () => running.current?.abort(), []);

  const start = async (request: Request, open: () => Promise<Eye> | Eye) => {
    running.current?.abort();
    const control = new AbortController();
    running.current = control;
    const show = (next: Filming) => control.signal.aborted || setState(next);
    show({ step: 'opening' });
    let eye: Eye | null = null;
    // Leaving the page must turn the camera off at once.
    control.signal.addEventListener('abort', () => eye?.stop());
    try {
      eye = await open();
      if (control.signal.aborted) return eye.stop();
      const camera = eye;
      show({ step: 'filming', eye: camera, move: null, number: 0 });
      const proof = await record(
        camera,
        request,
        (move, number) => {
          show({ step: 'filming', eye: camera, move, number });
          onMove?.(move);
        },
        control.signal,
      );
      show({ step: 'checking' });
      show({ step: 'done', proof, report: await examineProof(proof) });
    } catch (error) {
      show({
        step: 'failed',
        trouble: error instanceof EyeError ? error.trouble : null,
        message: error instanceof Error ? error.message : 'Something went wrong.',
      });
    }
  };
  const reset = () => {
    running.current?.abort();
    setState({ step: 'ready' });
  };
  return { state, start, reset };
}
