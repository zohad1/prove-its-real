import { beforeAll, describe, expect, it } from 'vitest';
import {
  checkSeal,
  type Move,
  newKeys,
  type Part,
  type Proof,
  packPart,
  packProof,
  printOf,
  type Request,
  requestText,
  seal,
  type Ticket,
  unpackPart,
  unpackProof,
  unseal,
} from '../src/index.ts';

const request: Request = {
  id: 'r1',
  what: 'The green bicycle',
  from: 'Sana',
  word: 'mango',
  at: 1,
};
const MOVES: Move[] = ['turn-left', 'step-right', 'closer'];
const part = (move: Move, i: number): Part => ({
  move,
  from: i * 4000,
  to: i * 4000 + 3500,
  frames: [{ at: i * 4000 + 5, jpeg: Uint8Array.of(1, 2, i) }],
  motion: [{ at: i * 4000 + 1.25, turn: [0.1, -0.2, 0.3] }],
});

let keys: CryptoKeyPair;
let ticket: Ticket;
let parts: Uint8Array<ArrayBuffer>[];
let proof: Proof;
beforeAll(async () => {
  keys = await newKeys();
  parts = MOVES.map((move, i) => packPart(part(move, i)));
  ticket = {
    film: 'f1',
    request: await printOf(requestText(request)),
    moves: MOVES.map((move, i) => ({ move, at: 1e6 + i * 4000 })),
    prints: await Promise.all(
      parts.map(async (one, i) => ({ print: await printOf(one), at: 1e6 + i * 4000 + 3700 })),
    ),
  };
  proof = { request, sealed: await seal(ticket, keys.privateKey), parts };
});
const problemOf = async (change: Partial<Proof>) => {
  const result = await checkSeal({ ...proof, ...change }, keys.publicKey);
  return 'problem' in result ? result.problem : null;
};

describe('the file', () => {
  it('comes back as it was', () => {
    expect(unpackPart(parts[1] as Uint8Array<ArrayBuffer>)).toEqual(part('step-right', 1));
    expect(unpackProof(packProof(proof))).toEqual(proof);
  });

  it('is refused when it is damaged, cut, or something else', () => {
    const bytes = packProof(proof);
    for (let size = 0; size < bytes.length; size++) {
      expect(unpackProof(bytes.slice(0, size))).toBeNull();
    }
    expect(unpackProof(new Uint8Array([...bytes, 0]))).toBeNull();
    expect(unpackProof(new Uint8Array(500).fill(255))).toBeNull();
    const [first] = parts as [Uint8Array<ArrayBuffer>];
    for (let size = 0; size < first.length; size++) {
      expect(() => unpackPart(first.slice(0, size))).toThrow();
    }
  });
});

describe('the seal', () => {
  it('confirms an honest film', async () => {
    expect(await problemOf({})).toBeNull();
  });

  it('is only valid with the key of the server', async () => {
    const other = await newKeys();
    expect(await unseal(proof.sealed, other.publicKey)).toBeNull();
    expect(await unseal(await seal(ticket, other.privateKey), keys.publicKey)).toBeNull();
    for (const text of ['', '.', 'a.b', `${proof.sealed}.x`, `x${proof.sealed}`]) {
      expect(await unseal(text, keys.publicKey)).toBeNull();
    }
  });

  it('notices a changed picture', async () => {
    const changed = parts.map((one) => one.slice());
    const last = changed[2] as Uint8Array;
    last.set([(last.at(-40) as number) ^ 1], last.length - 40);
    expect(await problemOf({ parts: changed })).toBe('changed');
  });

  it('notices parts that are missing or in another order', async () => {
    expect(await problemOf({ parts: parts.slice(1) })).toBe('moves');
    expect(await problemOf({ parts: parts.toReversed() })).toBe('changed');
  });

  it('notices a film that was made for somebody else', async () => {
    expect(await problemOf({ request: { ...request, id: 'r2' } })).toBe('request');
    expect(await problemOf({ request: { ...request, what: 'The red bicycle' } })).toBe('request');
  });

  const sealed = async (change: (ticket: Ticket) => void) => {
    const copy = structuredClone(ticket);
    change(copy);
    return problemOf({ sealed: await seal(copy, keys.privateKey) });
  };

  it('notices a film that is not finished', async () => {
    expect(await sealed(({ prints }) => prints.pop())).toBe('moves');
  });

  it('notices other moves than the ones that were asked for', async () => {
    expect(
      await sealed(({ moves }) => {
        moves[0] = { at: 1e6, move: 'turn-right' };
      }),
    ).toBe('moves');
  });

  it('notices a film that is longer or shorter than the time it had', async () => {
    const wait = (time: number) =>
      sealed(({ prints }) => {
        (prints[1] as { at: number }).at += time;
      });
    expect(await wait(1500)).toBeNull();
    expect(await wait(4000)).toBe('time');
  });
});
