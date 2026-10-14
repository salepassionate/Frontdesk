// Server-only. Gemini (Google AI Studio, free tier) for drafting photo
// captions the owner reviews before the AI narrates them.

const API = 'https://generativelanguage.googleapis.com/v1beta/models';

export const geminiConfigured = () => Boolean(process.env.GOOGLE_API_KEY?.trim());

/** Gemini's JSON answer to `prompt`, shaped by `schema` (Gemini's OpenAPI-style response schema). */
export async function generateJson<T>(prompt: string, schema: object, { maxOutputTokens = 16_000 } = {}): Promise<T> {
  const key = process.env.GOOGLE_API_KEY?.trim();
  if (!key) throw new Error('Add GOOGLE_API_KEY (a free Google AI Studio key) to import websites.');
  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
  const response = await fetch(`${API}/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.1, maxOutputTokens, responseMimeType: 'application/json', responseSchema: schema },
    }),
    signal: AbortSignal.timeout(180_000),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 429) throw new Error('Gemini free-tier limit reached — wait a minute and try again.');
    throw new Error(body?.error?.message ?? `Gemini returned HTTP ${response.status}`);
  }
  const text = (body?.candidates?.[0]?.content?.parts ?? []).map((part: { text?: string }) => part.text ?? '').join('');
  try { return JSON.parse(text) as T; }
  catch { throw new Error('Gemini returned an incomplete answer — try again, or import fewer pages.'); }
}

/** One short reply from Gemini for a prompt plus an image. */
export async function describeImage(prompt: string, image: { bytes: Buffer; type: string }) {
  const key = process.env.GOOGLE_API_KEY?.trim();
  if (!key) throw new Error('Add GOOGLE_API_KEY (a free Google AI Studio key) to suggest captions.');
  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
  const response = await fetch(`${API}/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }, { inline_data: { mime_type: image.type, data: image.bytes.toString('base64') } }] }],
      generationConfig: { temperature: 0.3, maxOutputTokens: 120 },
    }),
    signal: AbortSignal.timeout(30_000),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 429) throw new Error('Gemini free-tier limit reached — try again in a minute.');
    throw new Error(body?.error?.message ?? `Gemini returned HTTP ${response.status}`);
  }
  const text = (body?.candidates?.[0]?.content?.parts ?? []).map((part: { text?: string }) => part.text ?? '').join('').trim();
  if (!text) throw new Error('Gemini did not describe this photo — write the caption yourself.');
  return text.replace(/^["'\s]+|["'\s]+$/g, '');
}
