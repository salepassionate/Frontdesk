import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { parseLlm } from '@/lib/agents';
import { aiSettings } from '@/lib/ai-settings';
import { generateText } from '@/lib/gemini';

// "Test" in AI Agents › Model & key: one tiny call with the form's values (a key typed
// but not saved yet, or the saved one). The key is never stored or returned here.

function friendly(message: string) {
  if (/api key|API_KEY|permission|PERMISSION_DENIED|unauthenticated/i.test(message)) return 'Google did not accept this key. Check that you copied the whole key.';
  if (/not found|not supported|NOT_FOUND/i.test(message)) return 'Google does not know this model name. Pick one from the list or check the spelling.';
  if (/quota|rate limit|busy/i.test(message)) return 'The key works, but its limit is reached right now. Try again in a minute.';
  if (/timeout|aborted|fetch failed/i.test(message)) return 'Could not reach Google. Check the internet connection and try again.';
  return message.slice(0, 200) || 'The test did not work. Try again.';
}

export async function POST(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const body = await readJson(request);
    const saved = await aiSettings(business.id);
    const typedKey = String(body.apiKey ?? '').trim();
    if (typedKey && !/^[A-Za-z0-9_-]{20,200}$/.test(typedKey)) throw new HttpError(400, 'That does not look like a Google AI key. Copy the whole key from Google AI Studio.');
    const llm = parseLlm({ llm_model: body.model, llm_fallbacks: body.fallbacks });
    const models = llm.llm_model ? [llm.llm_model, ...(llm.llm_fallbacks ?? [])] : saved.models;
    const started = Date.now();
    try {
      const answer = await generateText({
        prompt: 'Reply with the single word: ready', maxOutputTokens: 16, temperature: 0,
        apiKey: typedKey || saved.apiKey, models,
      });
      return ok({ ok: true, latency_ms: Date.now() - started, model: answer.model, own_key: Boolean(typedKey) });
    } catch (error) {
      return ok({ ok: false, error: friendly(error instanceof Error ? error.message : '') });
    }
  } catch (error) { return fail(error); }
}
