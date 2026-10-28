import { HttpError, fail, ok, readJson, findBusiness, requireUser } from '@/lib/api-server';
import { runCopilotTurn } from '@/lib/owner-copilot-engine';

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const business = await findBusiness(user.id);

    const body = await readJson(request);
    const messages = Array.isArray(body.messages) ? body.messages : [];
    const currentRoute = typeof body.currentRoute === 'string' ? body.currentRoute : undefined;

    if (messages.length === 0) {
      throw new HttpError(400, 'Conversation message history is required.');
    }

    const result = await runCopilotTurn({
      businessId: business?.id ?? '00000000-0000-0000-0000-000000000000',
      currentRoute,
      messages,
    });

    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
