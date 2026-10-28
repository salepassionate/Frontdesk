import { HttpError } from './api-server';

// Server-side input checks shared by the services and knowledge APIs.

export const PRICE_TYPES = ['fixed', 'range', 'starting_at', 'call_for_price', 'free'] as const;

export type ServiceInput = {
  name: string; description: string; category: string; duration_minutes: number;
  price_type: (typeof PRICE_TYPES)[number]; price: number; price_max: number | null; is_active: boolean;
  images: string[];
};

export function parseService(body: Record<string, unknown>): ServiceInput {
  const name = String(body.name ?? '').trim();
  if (!name || name.length > 120) throw new HttpError(400, 'Service name is required (max 120 characters).');
  const description = String(body.description ?? '').trim();
  if (description.length > 1000) throw new HttpError(400, 'Description is too long.');
  const duration = Number(body.duration_minutes);
  if (!Number.isInteger(duration) || duration < 5 || duration > 480) throw new HttpError(400, 'Duration must be 5 to 480 minutes.');
  const priceType = String(body.price_type ?? 'fixed') as ServiceInput['price_type'];
  if (!PRICE_TYPES.includes(priceType)) throw new HttpError(400, 'Choose a price type.');
  const price = Number(body.price ?? 0);
  if (!Number.isFinite(price) || price < 0 || price > 10_000_000) throw new HttpError(400, 'Enter a valid price.');
  const priceMax = body.price_max === null || body.price_max === undefined || body.price_max === '' ? null : Number(body.price_max);
  if (priceType === 'range' && (priceMax === null || !Number.isFinite(priceMax) || priceMax < price)) {
    throw new HttpError(400, 'Enter a maximum price at least as high as the minimum.');
  }
  return {
    name, description, category: String(body.category ?? '').trim().slice(0, 80), duration_minutes: duration,
    price_type: priceType, price, price_max: priceType === 'range' ? priceMax : null, is_active: body.is_active !== false,
    images: Array.isArray(body.images) ? body.images.map(img => String(img).trim()).filter(Boolean).slice(0, 10) : [],
  };
}

export type FaqInput = { question: string; answer: string; category: string };

export function parseFaq(body: Record<string, unknown>): FaqInput {
  const question = String(body.question ?? '').trim();
  const answer = String(body.answer ?? '').trim();
  if (!question || question.length > 300) throw new HttpError(400, 'Question is required (max 300 characters).');
  if (!answer || answer.length > 2000) throw new HttpError(400, 'Answer is required (max 2000 characters).');
  return { question, answer, category: String(body.category ?? '').trim().slice(0, 80) };
}
