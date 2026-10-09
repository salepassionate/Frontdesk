import { HttpError, type BusinessRow } from './api-server';
import { query } from './db';
import { isImageUrl } from './uploads';
import { slugify } from './utils';
import { FONTS, SLUG_PATTERN, TEMPLATES, withDefaults, type SiteContent, type Website } from './website';

// Server-only. One website per business (agency_websites), APP_SPEC C18.

type Row = Omit<Website, 'content'> & { content: Partial<SiteContent> };

const COLUMNS = `slug, template, primary_color, secondary_color, font, agent_id, content, is_published,
  subscription_status, subscription_period_end`;

/** Saved website, or an unsaved default with a free slug from the business name. */
export async function getWebsite(business: Pick<BusinessRow, 'id' | 'name'>): Promise<Website & { saved: boolean }> {
  const [row] = await query<Row>(`select ${COLUMNS} from agency_websites where business_id = $1`, [business.id]);
  if (row) return { ...row, content: withDefaults(row.content, business.name), saved: true };
  const [details] = await query<{ phone: string; email: string; address: string; city: string; state: string }>(
    'select phone, email, address, city, state from businesses where id = $1', [business.id],
  );
  const content = withDefaults(null, business.name);
  content.contact = {
    ...content.contact,
    ...(details.phone ? { phone: details.phone } : {}), ...(details.email ? { email: details.email } : {}),
    ...(details.address ? { address: [details.address, details.city, details.state].filter(Boolean).join(', ') } : {}),
  };
  return {
    slug: await freeSlug(slugify(business.name)), template: 'serenity', primary_color: '#991b1b', secondary_color: '#dc2626',
    font: 'Inter', agent_id: null, content, is_published: false, subscription_status: 'none', subscription_period_end: null, saved: false,
  };
}

async function freeSlug(base: string) {
  const root = SLUG_PATTERN.test(base) ? base : `site-${base}`.slice(0, 40).replace(/-+$/, '') || 'my-site';
  for (let attempt = 0; attempt < 50; attempt++) {
    const candidate = attempt === 0 ? root : `${root}-${attempt + 1}`;
    if (await slugAvailable(candidate)) return candidate;
  }
  return `${root}-${Date.now().toString(36)}`;
}

export async function slugAvailable(slug: string, businessId?: string) {
  if (!SLUG_PATTERN.test(slug)) return false;
  const rows = await query<{ business_id: string }>('select business_id from agency_websites where slug = $1', [slug]);
  return !rows.length || rows[0].business_id === businessId;
}

const text = (value: unknown, max: number) => String(value ?? '').trim().slice(0, max);
const image = (value: unknown) => (typeof value === 'string' && isImageUrl(value) ? value : '');
const list = <T>(value: unknown, max: number, map: (item: Record<string, unknown>) => T) =>
  (Array.isArray(value) ? value : []).slice(0, max).map(item => map((item ?? {}) as Record<string, unknown>));

/** Validates everything the editor sends; images must be this app's uploads. */
export function parseWebsite(body: Record<string, unknown>, businessName: string) {
  const template = String(body.template ?? '');
  if (!TEMPLATES.some(entry => entry.id === template)) throw new HttpError(400, 'Choose a template.');
  const color = (value: unknown, label: string) => {
    const hex = String(value ?? '');
    if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new HttpError(400, `${label} must look like #991b1b.`);
    return hex.toLowerCase();
  };
  const slug = String(body.slug ?? '').trim().toLowerCase();
  if (!SLUG_PATTERN.test(slug)) throw new HttpError(400, 'Site URL: 3–48 lowercase letters, numbers or dashes.');
  const font = FONTS.includes(body.font as never) ? body.font as Website['font'] : 'Inter';
  const c = (body.content ?? {}) as Record<string, Record<string, unknown> & unknown>;
  const hero = (c.hero ?? {}) as Record<string, unknown>;
  const about = (c.about ?? {}) as Record<string, unknown>;
  const contact = (c.contact ?? {}) as Record<string, unknown>;
  const footer = (c.footer ?? {}) as Record<string, unknown>;
  const content: SiteContent = withDefaults({
    logo: image(c.logo), title: text(c.title, 120) || businessName, description: text(c.description, 300),
    hero: {
      headline: text(hero.headline, 140), subheadline: text(hero.subheadline, 400), image: image(hero.image),
      ctaPrimary: text(hero.ctaPrimary, 40), ctaSecondary: text(hero.ctaSecondary, 40),
      years: text(hero.years, 8), clients: text(hero.clients, 10), satisfaction: text(hero.satisfaction, 4),
    },
    about: {
      mission: text(about.mission, 1200), story: text(about.story, 2000), image: image(about.image),
      badges: (Array.isArray(about.badges) ? about.badges : []).map(badge => text(badge, 60)).filter(Boolean).slice(0, 10),
    },
    services: list(c.services, 20, item => ({
      icon: text(item.icon, 8), name: text(item.name, 80), description: text(item.description, 400), duration: text(item.duration, 30), price: text(item.price, 30),
    })),
    team: list(c.team, 20, item => ({ name: text(item.name, 80), role: text(item.role, 80), bio: text(item.bio, 400), photo: image(item.photo) })),
    testimonials: list(c.testimonials, 20, item => ({
      name: text(item.name, 80), quote: text(item.quote, 500), type: text(item.type, 60),
      rating: Math.min(5, Math.max(1, Math.round(Number(item.rating) || 5))),
    })),
    partners: (Array.isArray(c.partners) ? c.partners : []).map(partner => text(partner, 60)).filter(Boolean).slice(0, 20),
    faqs: list(c.faqs, 20, item => ({ question: text(item.question, 200), answer: text(item.answer, 1000) })),
    contact: { phone: text(contact.phone, 40), email: text(contact.email, 120), address: text(contact.address, 200), hours: text(contact.hours, 120), map: text(contact.map, 500) },
    footer: { tagline: text(footer.tagline, 160) },
  }, businessName);
  const agentId = typeof body.agent_id === 'string' && /^[0-9a-f-]{36}$/i.test(body.agent_id) ? body.agent_id : null;
  return {
    slug, template: template as Website['template'], primary_color: color(body.primary_color, 'Primary colour'),
    secondary_color: color(body.secondary_color, 'Secondary colour'), font, agent_id: agentId, content,
  };
}

/** A published site with an active (unexpired) subscription, for /sites/{slug}. */
export async function publishedSite(slug: string) {
  const [row] = await query<Row & { business_id: string; business_name: string; industry_id: string }>(
    `select ${COLUMNS.split(',').map(column => `w.${column.trim()}`).join(', ')}, w.business_id, b.name as business_name, b.industry_id
     from agency_websites w join businesses b on b.id = w.business_id
     where w.slug = $1 and w.is_published and b.is_active and w.subscription_status = 'active'
       and (w.subscription_period_end is null or w.subscription_period_end > now())`,
    [slug],
  );
  return row ? { ...row, content: withDefaults(row.content, row.business_name) } : null;
}
