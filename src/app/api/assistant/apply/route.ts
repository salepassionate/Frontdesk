import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { applyCopilotAction } from '@/lib/owner-copilot-engine';
import { type ProposeActionType, PROPOSE_TOOL_NAMES } from '@/lib/owner-copilot-tools';

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const business = await requireBusiness(user);

    const body = await readJson(request);
    const actionType = body.actionType as ProposeActionType;
    const payload = (body.payload && typeof body.payload === 'object' ? body.payload : {}) as Record<string, unknown>;

    if (!PROPOSE_TOOL_NAMES.includes(actionType)) {
      throw new HttpError(400, `Invalid or unsupported action type: ${actionType}`);
    }

    const result = await applyCopilotAction(business.id, actionType, payload);
    if (!result.success) {
      throw new HttpError(400, result.message);
    }

    return ok(result);
  } catch (error) {
    return fail(error);
  }
}
