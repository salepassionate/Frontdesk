import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import {
  AssistError, SYSTEM_PROMPT, cleanDescription, cleanFields, cleanRewrite, dailyLimit, decodeImage, descriptionPrompt, fieldsPrompt,
  fillableFields, improvePrompt, parseRequest, translatePrompt, type Attribute, type BuiltPrompt, type Language,
} from '@/lib/ai-assist-core';
import { aiSettings, botDefaults } from '@/lib/ai-settings';
import { listAttributes } from '@/lib/attributes';
import { query } from '@/lib/db';
import { generateText } from '@/lib/llm';
import { readImage } from '@/lib/uploads';

// The dashboard's AI assistant (the sparkle buttons): drafts a product description, product
// fields from a photo, a rewrite or a translation. Nothing is saved here; the owner reviews the
// suggestion and the page saves it. Same roles as editing the catalog (owner, manager). Each call
// counts against the shop's assist_per_day (ai_usage_daily.assist_calls).

function friendly(message: string) {
  if (/api key|API_KEY|permission|PERMISSION_DENIED|unauthenticated|unauthorized/i.test(message)) return 'The AI provider did not accept the key. Check it in AI Agents › Model & key.';
  if (/quota|rate limit|busy/i.test(message)) return 'The AI is busy right now. Try again in a minute.';
  if (/timeout|aborted|fetch failed/i.test(message)) return 'Could not reach the AI. Check the internet connection and try again.';
  return message.slice(0, 200) || 'The AI could not answer. Try again.';
}

export async function POST(request: Request) {
  try {
    const business = await requireBusiness(await requireUser());
    const body = await readJson(request);
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'Invalid request body.');

    const [shop] = await query<{ languages: string[]; bot_settings: unknown }>('select languages, bot_settings from businesses where id = $1', [business.id]);
    const known = await query<Language>('select code, name from languages where code = any($1)', [shop.languages]);
    const shopLanguages = shop.languages.map(code => known.find(language => language.code === code)).filter((language): language is Language => Boolean(language));

    let input: ReturnType<typeof parseRequest>;
    try { input = parseRequest(body, shopLanguages); }
    catch (error) { throw error instanceof AssistError ? new HttpError(error.status, error.message) : error; }

    const settings = await aiSettings(business.id);
    if (!settings.apiKey) throw new HttpError(503, 'The AI assistant is not set up. Add your AI key in AI Agents › Model & key, or ask the platform admin.');

    const limit = dailyLimit(shop.bot_settings, (await botDefaults()).assist_per_day);
    const [usage] = await query<{ used: number }>('select coalesce(sum(assist_calls), 0)::int as used from ai_usage_daily where business_id = $1 and day = current_date', [business.id]);
    if ((usage?.used ?? 0) >= limit) throw new HttpError(429, `You used all ${limit} AI assistant suggestions for today. It resets tomorrow.`);

    // Photos: the shop's uploads or small base64 images, read here so the AI sees the real bytes.
    const images: { bytes: Buffer; type: string }[] = [];
    if ('images' in input && input.images) {
      for (const image of input.images) {
        if (image.url) {
          const stored = await readImage(image.url.replace(/^\/uploads\//, ''));
          if (!stored) throw new HttpError(400, 'A photo could not be found. Upload it again.');
          images.push(stored);
        } else if (image.data) images.push(decodeImage(image.data));
      }
    }

    let built: BuiltPrompt;
    let fields: Attribute[] = [];
    let source = '';
    switch (input.task) {
      case 'product_description':
        source = [input.title, input.category, ...input.details.map(row => `${row.label} ${row.value}`)].join(' ');
        built = descriptionPrompt({ ...input, hasImages: images.length > 0 });
        break;
      case 'product_fields': {
        fields = fillableFields(await listAttributes(business, false), input.details.map(row => row.label));
        if (!fields.length) throw new HttpError(400, 'Every product field is already filled in, or none of them can be filled from a photo.');
        built = fieldsPrompt({ title: input.title, category: input.category, fields, known: input.details, language: input.language });
        break;
      }
      case 'improve_text':
        source = input.text;
        built = improvePrompt(input);
        break;
      case 'translate_text':
        source = input.text;
        built = translatePrompt(input);
        break;
    }

    let answer: Awaited<ReturnType<typeof generateText>>;
    try {
      answer = await generateText({
        system: SYSTEM_PROMPT, prompt: built.prompt, images, maxOutputTokens: built.maxOutputTokens,
        provider: settings.provider, apiKey: settings.apiKey, baseUrl: settings.baseUrl, models: settings.models,
        temperature: Math.min(settings.temperature ?? 0.4, input.task === 'product_fields' ? 0.2 : 0.7),
      });
    } catch (error) {
      await query('select ai_usage_assist($1, 0, 0)', [business.id]); // a failed attempt still counts, so a bad key cannot be hammered
      throw new HttpError(502, friendly(error instanceof Error ? error.message : ''));
    }
    await query('select ai_usage_assist($1, $2, $3)', [business.id, answer.inputTokens, answer.outputTokens]);

    try {
      switch (input.task) {
        case 'product_description': return ok(cleanDescription(answer.text, source));
        case 'product_fields': return ok({ fields: cleanFields(answer.text, fields) });
        case 'improve_text':
        case 'translate_text': return ok({ text: cleanRewrite(answer.text, source) });
      }
    } catch (error) { throw error instanceof AssistError ? new HttpError(error.status, error.message) : error; }
  } catch (error) { return fail(error); }
}
