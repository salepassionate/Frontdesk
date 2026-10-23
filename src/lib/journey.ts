// Customer-journey stages and sources shared by the Pipeline page and API
// (client and server safe). The database (db/journey.sql) moves buyers
// forward on its own; owners can set any stage, including Lost.

/** A customer stage as the API returns it (db/configurable.sql: the business's effective set). */
export type Stage = { key: string; label: string; label_am: string; kind: 'open' | 'won' | 'lost'; sort_order: number };

/** The stage a customer shows under: their own, or the first one when it is not in the set (old data). */
export const stageKeyOf = (stages: Stage[], key: string) => (stages.some(stage => stage.key === key) ? key : stages[0]?.key ?? key);
export const stageLabel = (stages: Stage[], key: string) => stages.find(stage => stage.key === key)?.label ?? stages[0]?.label ?? key;

/** Column colour by kind, then by position among the open stages (cool to warm). */
const OPEN_TONES = ['text-gray-300', 'text-sky-300', 'text-indigo-300', 'text-violet-300', 'text-amber-300'];
export function stageTone(stages: Stage[], key: string) {
  const stage = stages.find(item => item.key === key);
  if (stage?.kind === 'lost') return 'text-gray-500';
  if (stage?.kind === 'won') return 'text-emerald-300';
  const open = stages.filter(item => item.kind === 'open');
  const index = Math.max(0, open.findIndex(item => item.key === key));
  return OPEN_TONES[Math.min(OPEN_TONES.length - 1, Math.round((index / Math.max(1, open.length - 1)) * (OPEN_TONES.length - 1)))];
}

export const SOURCE_LABELS: Record<string, string> = {
  tiktok: 'TikTok', telegram: 'Telegram', facebook: 'Facebook', instagram: 'Instagram', youtube: 'YouTube',
  whatsapp: 'WhatsApp', google: 'Google', linkedin: 'LinkedIn', x: 'X', website: 'Website', referral: 'Referral',
  walk_in: 'Walk-in / phone', other: 'Other', '': 'Unknown',
};
export const sourceLabel = (id: string) => SOURCE_LABELS[id] ?? id.replace(/[-_]/g, ' ');

/** Sources an owner can pick when adding or editing a buyer by hand. */
export const MANUAL_SOURCES = ['walk_in', 'referral', 'telegram', 'tiktok', 'facebook', 'instagram', 'website', 'other'];

/** Days without activity after which an open buyer needs a follow-up. */
export const FOLLOW_UP_DAYS = 2;
