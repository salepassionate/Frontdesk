import { fail, ok, readJson, requireInternalSecret, requireUuid } from '@/lib/api-server';
import { updateActiveAgentPersona } from '@/lib/agents';

// Called by Owner Jarvis when the owner approves a "tweak the AI salesperson" action card.
// Updates the business's one active agent (see updateActiveAgentPersona). Authenticated with
// the shared INTERNAL_API_SECRET.

export async function PATCH(request: Request) {
  try {
    requireInternalSecret(request);
    const body = await readJson(request);
    const businessId = requireUuid(body.business_id, 'business');
    const agent = await updateActiveAgentPersona(businessId, body);
    return ok({ agent });
  } catch (error) { return fail(error); }
}
