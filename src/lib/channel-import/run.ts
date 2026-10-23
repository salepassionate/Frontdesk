import { query } from '../db';
import { analyzePosts } from './analyze';
import { readChannel } from './read';

// Server-only. One "Import from Telegram channel" run, started after the API has
// answered (next/server `after`): read posts → AI drafts → ready for review.
// Progress lives in channel_imports so the dashboard can poll it.

async function update(id: string, fields: Record<string, unknown>) {
  const keys = Object.keys(fields);
  await query(
    `update channel_imports set ${keys.map((key, index) => `${key} = $${index + 2}`).join(', ')}, updated_at = now() where id = $1`,
    // toWellFormed: a lone half-emoji in a post would make Postgres reject the JSON.
    [id, ...keys.map(key => (typeof fields[key] === 'object' && fields[key] !== null ? JSON.stringify(fields[key]).toWellFormed() : fields[key]))],
  );
}

// The business comes from the import row, so its own product fields (not just its industry's) shape the drafts.
export async function runChannelImport(id: string, channel: string, _industryId: string, currency: string) {
  try {
    const [run] = await query<{ business_id: string }>('select business_id from channel_imports where id = $1', [id]);
    if (!run) throw new Error('Import not found.');
    const posts = await readChannel(channel, {
      onProgress: read => update(id, { posts_read: read, message: `Reading @${channel}… ${read} posts` }),
    });
    await update(id, { status: 'analyzing', posts_read: posts.length, message: `Read ${posts.length} posts. Finding your products…` });
    const products = await analyzePosts(posts, run.business_id, currency);
    if (!products.length) {
      throw new Error(`We read ${posts.length} posts from @${channel} but found no products with a price. `
        + 'Products need a name and a price in the post to be imported.');
    }
    await update(id, { status: 'ready', message: `Found ${products.length} products — review them below`, draft: { products } });
  } catch (error) {
    console.error('channel import failed', error);
    await update(id, { status: 'failed', message: error instanceof Error ? error.message : 'The import failed.' }).catch(() => undefined);
  }
}
