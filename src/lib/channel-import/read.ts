import { parse, type HTMLElement } from 'node-html-parser';
import { HttpError } from '../api-server';
import { safeGet } from '../site-import/fetch';

// Server-only. Reads the latest posts of a PUBLIC Telegram channel from its web
// preview (https://t.me/s/<channel>) — no bot, account or login needed. Many shops
// already post every product there with a photo and a price.

export type ChannelPost = { id: number; text: string; photos: string[]; date: string };

const NAME = /^[A-Za-z][A-Za-z0-9_]{3,31}$/;
const PAGE_BYTES = 3 * 1024 * 1024;

/** "@shop", "t.me/shop", "https://t.me/s/shop/123" → "shop"; throws a friendly 400 otherwise. */
export function channelName(input: string) {
  const raw = String(input ?? '').trim();
  if (/t\.me\/(\+|joinchat\/)/i.test(raw)) {
    throw new HttpError(400, 'Private channel links (t.me/+…) cannot be read. Make the channel public, or use its @username.');
  }
  const name = raw.replace(/^@/, '').replace(/^(https?:\/\/)?(www\.)?(t|telegram)\.me\/(s\/)?/i, '').split(/[/?#]/)[0];
  if (!NAME.test(name)) throw new HttpError(400, 'Enter the channel\'s public username, e.g. @addisscents or t.me/addisscents.');
  return name;
}

function postText(node: HTMLElement | null) {
  if (!node) return '';
  // Line breaks matter: shops write one fact per line ("50ml — 2500 ብር").
  return parse(node.innerHTML.replace(/<br\s*\/?>/gi, '\n')).text.replace(/\n{3,}/g, '\n\n').trim();
}

function photoUrls(post: HTMLElement) {
  return post.querySelectorAll('.tgme_widget_message_photo_wrap')
    .map(wrap => /background-image:url\('([^']+)'\)/.exec(wrap.getAttribute('style') ?? '')?.[1] ?? '')
    .filter(url => url.startsWith('https://'));
}

async function readPage(name: string, before?: number) {
  const page = await safeGet(`https://t.me/s/${name}${before ? `?before=${before}` : ''}`, {
    accept: type => type.includes('text/html'), maxBytes: PAGE_BYTES,
  });
  if (!page) return [];
  return parse(page.body.toString('utf8')).querySelectorAll('.tgme_widget_message[data-post]').map(post => ({
    id: Number(post.getAttribute('data-post')?.split('/')[1] ?? 0),
    text: postText(post.querySelector('.tgme_widget_message_text')),
    photos: photoUrls(post),
    date: post.querySelector('.tgme_widget_message_date time')?.getAttribute('datetime') ?? '',
  })).filter(post => post.id > 0);
}

/** The channel's latest posts that have text or photos, newest first, up to `maxPosts`. */
export async function readChannel(name: string, { maxPosts = 80, onProgress }: {
  maxPosts?: number; onProgress?: (postsRead: number) => Promise<unknown>;
} = {}) {
  const posts = new Map<number, ChannelPost>();
  let before: number | undefined;
  for (let pageNo = 0; pageNo < 8 && posts.size < maxPosts; pageNo++) {
    const page = await readPage(name, before);
    const fresh = page.filter(post => !posts.has(post.id));
    if (!fresh.length) break;
    for (const post of fresh) if (post.text || post.photos.length) posts.set(post.id, post);
    before = Math.min(...page.map(post => post.id));
    await onProgress?.(posts.size);
    if (before <= 1) break;
  }
  if (!posts.size) {
    throw new Error(`We could not read any posts from @${name}. Check that the channel exists, is public, and has posts.`);
  }
  return joinPhotoPosts([...posts.values()].sort((a, b) => b.id - a.id).slice(0, maxPosts));
}

/**
 * Many shops post the photo, then the text as a separate post (or the other way round).
 * A text post without photos takes the photos of the photo-only post right before it
 * (or right after it), and that photo-only post is dropped.
 */
export function joinPhotoPosts(posts: ChannelPost[]) {
  const byId = new Map(posts.map(post => [post.id, post]));
  const used = new Set<number>();
  for (const post of posts) {
    if (!post.text || post.photos.length) continue;
    for (const id of [post.id - 1, post.id - 2, post.id + 1]) {
      const photo = byId.get(id);
      if (photo && !photo.text && photo.photos.length && !used.has(id)) {
        post.photos = photo.photos;
        used.add(id);
        break;
      }
    }
  }
  return posts.filter(post => !used.has(post.id));
}
