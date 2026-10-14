// Customer-journey stages and sources shared by the Pipeline page and API
// (client and server safe). The database (db/journey.sql) moves buyers
// forward on its own; owners can set any stage, including Lost.

export const STAGES = [
  { id: 'new', label: 'New', hint: 'Contact details, nothing else yet' },
  { id: 'engaged', label: 'Engaged', hint: 'Asked questions, left a message or a call-back request' },
  { id: 'visit_booked', label: 'Visit booked', hint: 'Has a site visit or appointment coming up' },
  { id: 'visited', label: 'Visited', hint: 'Came to the visit — time to close' },
  { id: 'reserved', label: 'Reserved', hint: 'Paid a deposit or ordered' },
  { id: 'paying', label: 'Paying', hint: 'Paying installments' },
  { id: 'handed_over', label: 'Handed over', hint: 'Deal complete' },
  { id: 'lost', label: 'Lost', hint: 'Not buying for now' },
] as const;
export type StageId = (typeof STAGES)[number]['id'];
export const isStage = (value: unknown): value is StageId => STAGES.some(stage => stage.id === value);
export const stageLabel = (id: string) => STAGES.find(stage => stage.id === id)?.label ?? id;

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
