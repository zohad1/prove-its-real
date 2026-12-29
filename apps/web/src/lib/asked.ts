import { isRequest, type Request } from '@prove/witness';

/** The requests that were made on this device, the newest first. */
const NAME = 'asked';
const MOST = 30;

export function asked(): Request[] {
  try {
    const all: unknown = JSON.parse(localStorage.getItem(NAME) ?? '[]');
    return Array.isArray(all) ? all.filter(isRequest) : [];
  } catch {
    return [];
  }
}

const write = (requests: Request[]) => {
  try {
    localStorage.setItem(NAME, JSON.stringify(requests.slice(0, MOST)));
  } catch {
    // A private window without storage. The link works anyway.
  }
};
export const remember = (request: Request) => write([request, ...asked()]);
export const forget = (id: string) => write(asked().filter((one) => one.id !== id));
