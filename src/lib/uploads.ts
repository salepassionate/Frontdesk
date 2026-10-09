import { randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

// Server-only. Photos live on this computer in ./uploads (git-ignored) and are
// served by /uploads/{file}. Only images; the type is taken from the file's
// first bytes, not from the browser's claim.

export const UPLOAD_DIR = path.join(process.cwd(), 'uploads');
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const SIGNATURES: { ext: string; type: string; matches: (bytes: Buffer) => boolean }[] = [
  { ext: 'jpg', type: 'image/jpeg', matches: b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: 'png', type: 'image/png', matches: b => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { ext: 'webp', type: 'image/webp', matches: b => b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP' },
  { ext: 'gif', type: 'image/gif', matches: b => b.subarray(0, 4).toString() === 'GIF8' },
];

export const FILE_PATTERN = /^[a-f0-9]{24}\.(jpg|png|webp|gif)$/;

/** Saves an image and returns its public URL, or throws a user-facing Error. */
export async function saveImage(bytes: Buffer) {
  if (bytes.length > MAX_UPLOAD_BYTES) throw new Error('Photos must be 5 MB or smaller.');
  const kind = SIGNATURES.find(signature => signature.matches(bytes));
  if (!kind) throw new Error('Upload a JPG, PNG, WebP or GIF image.');
  const name = `${randomBytes(12).toString('hex')}.${kind.ext}`;
  await mkdir(UPLOAD_DIR, { recursive: true });
  await writeFile(path.join(UPLOAD_DIR, name), bytes);
  return `/uploads/${name}`;
}

export async function readImage(name: string) {
  if (!FILE_PATTERN.test(name)) return null;
  try {
    const bytes = await readFile(path.join(UPLOAD_DIR, name));
    const type = SIGNATURES.find(signature => signature.ext === name.split('.').pop())!.type;
    return { bytes, type };
  } catch {
    return null;
  }
}

/** Keeps only URLs this app issued, so stored image lists can't point elsewhere. */
export function cleanImageList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map(String).filter(url => url.startsWith('/uploads/') && FILE_PATTERN.test(url.slice(9))).slice(0, 12);
}
