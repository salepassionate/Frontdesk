import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { describeImage } from '@/lib/gemini';
import { readImage } from '@/lib/uploads';

/**
 * "Suggest caption" in the Catalog photo editor: Gemini drafts a short,
 * factual caption for one of the business's uploaded photos. The owner
 * edits/approves it; the AI receptionist narrates approved captions only.
 */
export async function POST(request: Request) {
  try {
    await requireBusiness(await requireUser());
    const body = await readJson(request);
    const name = String(body.image ?? '').replace(/^\/uploads\//, '');
    const image = await readImage(name);
    if (!image || image.type === 'application/pdf') throw new HttpError(400, 'Photo not found.');
    const listing = String(body.title ?? '').trim().slice(0, 160);
    const prompt = [
      'You write photo captions for a real estate or business listing.',
      listing ? `The listing is: "${listing}".` : '',
      'Describe only what is clearly visible in this photo, in one sentence of at most 20 words,',
      'the way a sales agent would point it out to a buyer (e.g. "Bright living room with large windows and a balcony").',
      'Do not guess sizes, prices, locations or anything not visible. Reply with the caption only.',
    ].filter(Boolean).join(' ');
    try {
      return ok({ caption: (await describeImage(prompt, image)).slice(0, 300) });
    } catch (error) {
      throw new HttpError(400, error instanceof Error ? error.message : 'Could not suggest a caption.');
    }
  } catch (error) { return fail(error); }
}
