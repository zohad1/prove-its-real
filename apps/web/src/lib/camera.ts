import type { Eye } from './eye.ts';

export type Trouble = 'no-camera' | 'refused' | 'no-motion' | 'sideways';

export class EyeError extends Error {
  readonly trouble: Trouble;
  constructor(trouble: Trouble) {
    super(trouble);
    this.trouble = trouble;
  }
}

const RADIANS = Math.PI / 180;

type Asking = { requestPermission?: () => Promise<'granted' | 'denied'> };

/** An iPhone asks for the motion sensor, and only right after a touch. So this comes first. */
async function allowMotion() {
  if (typeof DeviceMotionEvent === 'undefined') throw new EyeError('no-motion');
  const { requestPermission } = DeviceMotionEvent as unknown as Asking;
  if (!requestPermission) return;
  const answer = await requestPermission.call(DeviceMotionEvent).catch(() => 'denied');
  if (answer !== 'granted') throw new EyeError('refused');
}

const hasTurn = ({ rotationRate }: DeviceMotionEvent) => typeof rotationRate?.alpha === 'number';

/** Computers have the event, but never a value in it. */
function motionComes(): Promise<void> {
  return new Promise((done, fail) => {
    const finish = (result: () => void) => {
      clearTimeout(timer);
      removeEventListener('devicemotion', listen);
      result();
    };
    const listen = (event: DeviceMotionEvent) => hasTurn(event) && finish(done);
    const timer = setTimeout(() => finish(() => fail(new EyeError('no-motion'))), 1500);
    addEventListener('devicemotion', listen);
  });
}

async function openCamera(): Promise<MediaStream> {
  if (!navigator.mediaDevices) throw new EyeError('no-camera');
  const size = { width: { ideal: 1280 }, height: { ideal: 960 }, frameRate: { ideal: 30 } };
  return navigator.mediaDevices
    .getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, ...size } })
    .catch((error: DOMException) => {
      throw new EyeError(error.name === 'NotAllowedError' ? 'refused' : 'no-camera');
    });
}

/** The camera at the back of this phone, with its motion sensor. */
export async function openPhone(): Promise<Eye> {
  await allowMotion();
  await motionComes();
  const stream = await openCamera();
  const close = () => {
    for (const track of stream.getTracks()) track.stop();
  };
  const view = document.createElement('video');
  view.muted = true;
  view.playsInline = true;
  view.srcObject = stream;
  await view.play();
  if (view.videoWidth > view.videoHeight) {
    close();
    throw new EyeError('sideways');
  }

  let frame = 0;
  let listen: ((event: DeviceMotionEvent) => void) | null = null;
  return {
    view,
    start(seen, moved) {
      const next = (now: number, data: VideoFrameCallbackMetadata) => {
        seen(data.captureTime ?? now);
        frame = view.requestVideoFrameCallback(next);
      };
      frame = view.requestVideoFrameCallback(next);
      listen = ({ rotationRate, timeStamp }) => {
        const { alpha, beta, gamma } = rotationRate ?? {};
        if (typeof alpha !== 'number' || typeof beta !== 'number' || typeof gamma !== 'number') {
          return;
        }
        // The sensor counts degrees around x to the right, y up and z out of the screen. The camera
        // at the back has y down and z away from the screen.
        moved({ at: timeStamp, turn: [alpha * RADIANS, -beta * RADIANS, -gamma * RADIANS] });
      };
      addEventListener('devicemotion', listen);
    },
    stop() {
      view.cancelVideoFrameCallback(frame);
      if (listen) removeEventListener('devicemotion', listen);
      close();
    },
  };
}
