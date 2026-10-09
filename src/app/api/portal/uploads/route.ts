import { HttpError, fail, ok, requireUser } from '@/lib/api-server';
import { saveImage } from '@/lib/uploads';

// Support ticket attachments (images or PDF, 5 MB) for any signed-in user.
export async function POST(request: Request) {
  try {
    await requireUser();
    const form = await request.formData().catch(() => null);
    const file = form?.get('file');
    if (!(file instanceof File)) throw new HttpError(400, 'Choose a file to attach.');
    try {
      const url = await saveImage(Buffer.from(await file.arrayBuffer()), { allowPdf: true });
      return ok({ url, name: file.name.slice(0, 120), size: file.size }, 201);
    } catch (error) {
      throw new HttpError(400, error instanceof Error ? error.message : 'Upload failed.');
    }
  } catch (error) { return fail(error); }
}
