/**
 * Makes a new key for the server and writes it to a file, so that it never shows up on a screen.
 *
 *     npm run key -- signing-key.json
 */
import { writeFile } from 'node:fs/promises';
import { newKeys } from '../packages/witness/src/seal.ts';

const file = process.argv[2];
if (!file) throw new Error('Say where to write the key: npm run key -- signing-key.json');
const { kty, crv, x, y, d } = await crypto.subtle.exportKey('jwk', (await newKeys()).privateKey);
await writeFile(file, JSON.stringify({ kty, crv, x, y, d }), { flag: 'wx', mode: 0o600 });
console.log(`The new key is in ${file}. Keep it secret, and do not add it to git.`);
