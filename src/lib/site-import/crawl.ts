import { parse, type HTMLElement } from 'node-html-parser';
import { safeGet } from './fetch';

// Server-only. Reads a business's own website for the import: the home page,
// its sitemap and same-site links (most useful pages first), keeping each
// page's text, its images with their alt text and nearby text, contact
// details and social media links. No JavaScript runs, so sites that only
// render in the browser yield little; the caller reports that.

export type CrawledImage = { id: string; src: string; alt: string; context: string; page: string };
export type CrawledPage = { url: string; title: string; text: string };
export type CrawlResult = {
  origin: string; pages: CrawledPage[]; images: CrawledImage[];
  socials: Record<string, string>; phones: string[]; emails: string[];
};

const MAX_HTML_BYTES = 2 * 1024 * 1024;
const MAX_PAGE_TEXT = 8_000;
// High enough for a full retail catalog (one photo per product page, well past a hundred
// products); photo URLs are cheap to collect — only the ones the owner keeps get downloaded,
// in apply.ts.
const MAX_IMAGES = 600;

// Pages most likely to describe what the business sells come first.
const USEFUL = /project|propert|listing|apartment|villa|home|house|unit|condo|price|payment|plan|about|contact|faq|service|location|gallery|sale|rent|offer|product|menu|ፕሮጀክት|ቤት/i;
// ?s= is WordPress's own search box — a search-results page for one brand relists products that
// already have their own dedicated page elsewhere, so crawling it only adds near-duplicates.
// product-category/product-tag are WooCommerce's own category grids — same duplication, and each
// product tile's "Add to cart" link on them is its own crawlable URL (?add-to-cart=<id>) that just
// reloads that same grid, so without filtering these out one category page becomes dozens of
// near-identical "pages" (one per product in it) and crowds out real content.
const SKIP = /\.(pdf|zip|docx?|xlsx?|pptx?|mp4|mp3|jpe?g|png|gif|webp|svg)(\?|$)|\/(wp-admin|wp-login|cart|checkout|account|login|signup|tag|author|feed|product-category|product-tag)\b|[?&](replytocom|share|s|add-to-cart|rating_filter|orderby)=/i;

const SOCIAL_HOSTS: Record<string, RegExp> = {
  youtube: /(^|\.)youtube\.com$|(^|\.)youtu\.be$/,
  tiktok: /(^|\.)tiktok\.com$/,
  instagram: /(^|\.)instagram\.com$/,
  facebook: /(^|\.)facebook\.com$|(^|\.)fb\.com$/,
  telegram: /(^|\.)t\.me$|(^|\.)telegram\.me$/,
  linkedin: /(^|\.)linkedin\.com$/,
  x: /(^|\.)twitter\.com$|(^|\.)x\.com$/,
};

const isHtml = (type: string) => type.includes('text/html') || type.includes('application/xhtml');
const clean = (text: string) => text.replace(/\s+/g, ' ').trim();
/** First `max` characters without splitting an emoji (a split one breaks Postgres JSON). */
const cut = (text: string, max: number) => Array.from(text).slice(0, max).join('');

function sameSite(url: URL, origin: URL) {
  return url.hostname.replace(/^www\./, '') === origin.hostname.replace(/^www\./, '');
}

function normalise(href: string, base: URL): URL | null {
  try {
    const url = new URL(href, base);
    url.hash = '';
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return url;
  } catch { return null; }
}

// A storefront's own product page almost always repeats a "Related products" / "You may also
// like" / "Customers also bought" block — other items' name+price teasers that would otherwise
// read as if they belonged to THIS page, duplicating them (or inventing a confused merge of two
// products) when the AI extracts an item from it.
const RELATED_CLASS = /related|up-?sells?|cross-?sells?|also-bought|also-like|you-may-also/i;

function stripRelated(root: HTMLElement) {
  for (const tag of root.querySelectorAll('*')) {
    const cls = tag.getAttribute('class') ?? '';
    if (RELATED_CLASS.test(cls)) tag.remove();
  }
}

// A page-builder theme often puts a phone/email in a plain <span> inside a styled <a> with no
// real tel:/mailto: href (confirmed on a real contact page) — pageText()'s block-tag list below
// skips both, so these would otherwise never reach the AI. Scanned over the page's full text,
// independent of which tags end up in the AI-visible summary.
const EMAIL_RE = /[\w.+-]+@[a-z0-9-]+\.[a-z]{2,}(?:\.[a-z]{2,})?/gi;
// Ethiopian mobile numbers (09/07, 10 digits), with or without +251 / spaces / dashes.
const PHONE_RE = /(?<!\d)(?:\+?251[\s-]?)?0?[79]\d(?:[\s-]?\d){7}(?!\d)/g;

// Cloudflare's anti-spam "Email Address Obfuscation" replaces a real address with
// `[email protected]` and a decode script that only runs in a real browser — we don't run
// JavaScript, so EMAIL_RE above would never see it. The address is recoverable without JS: it's
// XOR'd with a one-byte key, both given as hex in data-cfemail (confirmed against a real page).
function cfDecodeEmail(hex: string): string {
  try {
    const key = parseInt(hex.slice(0, 2), 16);
    let email = '';
    for (let i = 2; i < hex.length; i += 2) email += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16) ^ key);
    return email;
  } catch { return ''; }
}

function extractContacts(root: HTMLElement, into: Pick<CrawlResult, 'phones' | 'emails'>) {
  for (const span of root.querySelectorAll('.__cf_email__')) {
    const decoded = cfDecodeEmail(span.getAttribute('data-cfemail') ?? '');
    if (decoded) into.emails.push(decoded);
  }
  const text = root.text;
  for (const match of text.matchAll(EMAIL_RE)) into.emails.push(match[0]);
  for (const match of text.matchAll(PHONE_RE)) into.phones.push(clean(match[0]));
}

/** Page text without navigation, scripts, related-product teasers and footers' boilerplate.
 * `stripRelated` already ran in readPage, before images and links were read too. */
function pageText(root: HTMLElement) {
  for (const tag of root.querySelectorAll('script, style, noscript, svg, iframe, nav, form')) tag.remove();
  const main = root.querySelector('main') ?? root.querySelector('article') ?? root.querySelector('body') ?? root;
  const blocks = main.querySelectorAll('h1, h2, h3, h4, p, li, td, th, dt, dd, figcaption, address, span.price, .price');
  const text = blocks.length ? blocks.map(block => clean(block.text)).filter(line => line.length > 1) : [clean(main.text)];
  return cut([...new Set(text)].join('\n'), MAX_PAGE_TEXT);
}

function imageSource(img: HTMLElement) {
  const srcset = img.getAttribute('srcset') ?? img.getAttribute('data-srcset') ?? '';
  const largest = srcset.split(',').map(part => part.trim().split(/\s+/)).filter(part => part[0])
    .sort((a, b) => parseInt(b[1] ?? '0') - parseInt(a[1] ?? '0'))[0]?.[0];
  return largest ?? img.getAttribute('data-src') ?? img.getAttribute('data-lazy-src') ?? img.getAttribute('src') ?? '';
}

async function sitemapUrls(origin: URL): Promise<string[]> {
  const found: string[] = [];
  const queue = [new URL('/sitemap.xml', origin).href, new URL('/sitemap_index.xml', origin).href];
  const robots = await safeGet(new URL('/robots.txt', origin), { accept: () => true, maxBytes: 200_000 }).catch(() => null);
  for (const line of robots?.body.toString('utf8').split('\n') ?? []) {
    const match = line.match(/^\s*sitemap:\s*(\S+)/i);
    if (match) queue.unshift(match[1]);
  }
  const seen = new Set<string>();
  while (queue.length && seen.size < 6) {
    const next = queue.shift()!;
    if (seen.has(next)) continue;
    seen.add(next);
    const response = await safeGet(next, { accept: type => type.includes('xml') || type.includes('text'), maxBytes: MAX_HTML_BYTES }).catch(() => null);
    if (!response) continue;
    for (const [, loc] of response.body.toString('utf8').matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)) {
      if (/sitemap[^/]*\.xml/i.test(loc)) queue.push(loc); else found.push(loc);
    }
  }
  return found;
}

export async function crawlSite(start: string, { maxPages = 30, onProgress }: {
  maxPages?: number; onProgress?: (pagesRead: number) => Promise<void> | void;
} = {}): Promise<CrawlResult> {
  const first = await safeGet(start, { accept: isHtml, maxBytes: MAX_HTML_BYTES });
  if (!first) throw new Error('The website did not return a web page. Check the address and try again.');
  const origin = new URL(first.url.origin);
  const result: CrawlResult = { origin: origin.href, pages: [], images: [], socials: {}, phones: [], emails: [] };
  const queued = new Set<string>([first.url.href]);
  const queue: string[] = [];
  const imageSeen = new Set<string>();

  function enqueue(url: URL | null) {
    if (!url || !sameSite(url, origin) || SKIP.test(url.pathname + url.search) || queued.has(url.href)) return;
    queued.add(url.href);
    queue.push(url.href);
  }

  function readPage(url: URL, html: string) {
    const root = parse(html, { comment: false });
    // Removed up front — before images and links are read too, not just the text — so a
    // "related products" thumbnail/link never gets mistaken for part of this page's own item.
    stripRelated(root);
    const title = clean(root.querySelector('title')?.text ?? root.querySelector('h1')?.text ?? '');
    for (const anchor of root.querySelectorAll('a[href]')) {
      const href = anchor.getAttribute('href') ?? '';
      if (href.startsWith('tel:')) { result.phones.push(clean(decodeURIComponent(href.slice(4)))); continue; }
      if (href.startsWith('mailto:')) { result.emails.push(clean(decodeURIComponent(href.slice(7).split('?')[0]))); continue; }
      const link = normalise(href, url);
      if (!link) continue;
      const network = Object.entries(SOCIAL_HOSTS).find(([, host]) => host.test(link.hostname.toLowerCase()))?.[0];
      if (network) {
        if (!result.socials[network] && link.pathname.length > 1 && !/\/(share|sharer|intent)/i.test(link.pathname)) result.socials[network] = link.href;
        continue;
      }
      enqueue(link);
    }
    for (const img of root.querySelectorAll('img')) {
      if (result.images.length >= MAX_IMAGES) break;
      const src = normalise(imageSource(img), url);
      if (!src || imageSeen.has(src.href) || /\.svg(\?|$)|logo|icon|sprite|avatar|placeholder|loader|pixel/i.test(src.href)) continue;
      const width = Number(img.getAttribute('width') ?? 0);
      if (width && width < 200) continue;
      imageSeen.add(src.href);
      const figure = img.closest('figure') ?? img.parentNode;
      const context = cut(clean((img.closest('figure')?.querySelector('figcaption')?.text ?? '') + ' ' + (figure?.parentNode?.text ?? '')), 240);
      result.images.push({ id: `img${result.images.length + 1}`, src: src.href, alt: clean(img.getAttribute('alt') ?? ''), context, page: url.href });
    }
    const text = pageText(root);
    // After pageText() has stripped <script>/<style>/nav/form, so the regex scan below only sees
    // real page content, not JS/CSS noise.
    extractContacts(root, result);
    if (text) result.pages.push({ url: url.href, title, text });
  }

  readPage(first.url, first.body.toString('utf8'));
  await onProgress?.(1);
  for (const loc of await sitemapUrls(origin)) enqueue(normalise(loc, origin));

  while (queue.length && result.pages.length < maxPages) {
    queue.sort((a, b) => Number(USEFUL.test(b)) - Number(USEFUL.test(a)));
    const next = queue.shift()!;
    const page = await safeGet(next, { accept: isHtml, maxBytes: MAX_HTML_BYTES }).catch(() => null);
    if (page && sameSite(page.url, origin)) readPage(page.url, page.body.toString('utf8'));
    await onProgress?.(result.pages.length);
  }

  result.phones = [...new Set(result.phones)].slice(0, 5);
  result.emails = [...new Set(result.emails)].slice(0, 5);
  return result;
}
