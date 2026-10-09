import { HttpError, fail, ok } from '@/lib/api-server';
import { currentUser } from '@/lib/auth';
import { saveImage } from '@/lib/uploads';

// Appeal documents (images or PDF, 5 MB) for a suspended account.
export async function POST(request: Request) {
  try {
    const user = await currentUser();
    if (!user || user.status !== 'suspended') throw new HttpError(403, 'Only suspended accounts can upload appeal documents.');
    const form = await request.formData().catch(() => null);
    const file = form?.get('file');
    if (!(file instanceof File)) throw new HttpError(400, 'Choose a file.');
    try {
      return ok({ url: await saveImage(Buffer.from(await file.arrayBuffer()), { allowPdf: true }), name: file.name.slice(0, 120), size: file.size }, 201);
    } catch (error) {
      throw new HttpError(400, error instanceof Error ? error.message : 'Upload failed.');
    }
  } catch (error) { return fail(error); }
}
