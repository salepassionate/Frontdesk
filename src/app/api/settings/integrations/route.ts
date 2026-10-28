import { fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';

export async function GET() {
  try {
    const user = await requireUser();
    const business = await requireBusiness(user);

    const [biz] = await query<{
      ai_api_key: string;
      bot_settings: Record<string, unknown>;
    }>(`select ai_api_key, bot_settings from businesses where id = $1`, [business.id]);

    const integrations = (biz?.bot_settings?.integrations ?? {}) as Record<string, unknown>;

    return ok({
      higgsfield_api_key: String(integrations.higgsfield_api_key || ''),
      custom_gemini_key: biz?.ai_api_key || '',
      image_style: String(integrations.image_style || 'studio_commercial'),
      default_voice_persona: String(integrations.default_voice_persona || 'jarvis'),
      continuous_voice: integrations.continuous_voice !== false,
    });
  } catch (error) {
    return fail(error);
  }
}

export async function PUT(request: Request) {
  try {
    const user = await requireUser();
    const business = await requireBusiness(user);
    const body = (await readJson(request)) as Record<string, unknown>;

    const higgsfieldApiKey = String(body.higgsfield_api_key || '').trim();
    const customGeminiKey = String(body.custom_gemini_key || '').trim();
    const imageStyle = String(body.image_style || 'studio_commercial').trim();
    const defaultVoicePersona = String(body.default_voice_persona || 'jarvis').trim();
    const continuousVoice = body.continuous_voice !== false;

    const integrationsPayload = {
      higgsfield_api_key: higgsfieldApiKey,
      image_style: imageStyle,
      default_voice_persona: defaultVoicePersona,
      continuous_voice: continuousVoice,
    };

    await query(
      `update businesses
       set ai_api_key = $1,
           bot_settings = jsonb_set(coalesce(bot_settings, '{}'::jsonb), '{integrations}', $2::jsonb),
           updated_at = now()
       where id = $3`,
      [customGeminiKey, JSON.stringify(integrationsPayload), business.id],
    );

    return ok({ ok: true, message: 'Integrations updated successfully' });
  } catch (error) {
    return fail(error);
  }
}
