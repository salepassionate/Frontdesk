import { randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

// Server-only. Uploads live on this computer in ./uploads (git-ignored) and are
// served by /uploads/{file}: catalog photos (images only) and support ticket
// attachments (images or PDF). The type comes from the file's first bytes, not
// from the browser's claim. Names are random, so files are found only by link.

export const UPLOAD_DIR = path.join(process.cwd(), 'uploads');
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const SIGNATURES: { ext: string; type: string; matches: (bytes: Buffer) => boolean }[] = [
  { ext: 'jpg', type: 'image/jpeg', matches: b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: 'png', type: 'image/png', matches: b => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { ext: 'webp', type: 'image/webp', matches: b => b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP' },
  { ext: 'gif', type: 'image/gif', matches: b => b.subarray(0, 4).toString() === 'GIF8' },
  { ext: 'pdf', type: 'application/pdf', matches: b => b.subarray(0, 5).toString() === '%PDF-' },
];

export const FILE_PATTERN = /^[a-f0-9]{24}\.(jpg|png|webp|gif|pdf)$/;

/** Saves an image (or, with allowPdf, a PDF) and returns its URL; throws a user-facing Error. */
export async function saveImage(bytes: Buffer, { allowPdf = false } = {}) {
  if (bytes.length > MAX_UPLOAD_BYTES) throw new Error('Files must be 5 MB or smaller.');
  const kind = SIGNATURES.find(signature => signature.matches(bytes) && (allowPdf || signature.ext !== 'pdf'));
  if (!kind) throw new Error(allowPdf ? 'Attach a JPG, PNG, WebP, GIF or PDF file.' : 'Upload a JPG, PNG, WebP or GIF image.');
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
  return value.map(String).filter(url => isImageUrl(url)).slice(0, 12);
}

export function isImageUrl(url: string) {
  return url.startsWith('/uploads/') && FILE_PATTERN.test(url.slice(9)) && !url.endsWith('.pdf');
}

export function isUploadUrl(url: string) {
  return url.startsWith('/uploads/') && FILE_PATTERN.test(url.slice(9));
}
