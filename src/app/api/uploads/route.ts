import { HttpError, fail, ok, requireBusiness, requireUser } from '@/lib/api-server';
import { saveImage } from '@/lib/uploads';

// Photo upload for catalog items (business owners only). Body: multipart "file".
export async function POST(request: Request) {
  try {
    await requireBusiness(await requireUser());
    const form = await request.formData().catch(() => null);
    const file = form?.get('file');
    if (!(file instanceof File)) throw new HttpError(400, 'Choose a photo to upload.');
    try {
      return ok({ url: await saveImage(Buffer.from(await file.arrayBuffer())) }, 201);
    } catch (error) {
      throw new HttpError(400, error instanceof Error ? error.message : 'Upload failed.');
    }
  } catch (error) { return fail(error); }
}
