import { readImage } from '@/lib/uploads';

// Public photo files saved by /api/uploads.
export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const image = await readImage(file);
  if (!image) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(image.bytes), {
    headers: {
      'Content-Type': image.type,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      // PDFs download instead of opening on this site's origin.
      ...(image.type === 'application/pdf' ? { 'Content-Disposition': `attachment; filename="${file}"` } : {}),
    },
  });
}
