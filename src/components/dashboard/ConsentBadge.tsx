import { StatusPill } from '@/components/ui/StatusPill';
import { cn } from '@/lib/utils';

// Campaigns with consent (db/campaigns.sql): whether a Telegram buyer gets
// marketing messages. Nothing is shown while the bot has not asked yet.

export type Consent = 'unknown' | 'yes' | 'no' | 'blocked';

const BADGES: Record<Exclude<Consent, 'unknown'>, { label: string; tone: 'green' | 'gray' | 'red'; title: string }> = {
  yes: { label: '🔔 Subscribed', tone: 'green', title: 'Said yes to updates — gets your campaigns' },
  no: { label: 'Opted out', tone: 'gray', title: 'Said no or stop — gets no marketing messages' },
  blocked: { label: 'Blocked the bot', tone: 'red', title: 'Blocked your bot on Telegram — no messages reach them' },
};

export function ConsentBadge({ consent, className }: { consent: Consent | null | undefined; className?: string }) {
  if (!consent || consent === 'unknown') return null;
  const badge = BADGES[consent];
  return (
    <span title={badge.title}>
      <StatusPill tone={badge.tone} className={cn('px-2 text-[10px] normal-case', className)}>{badge.label}</StatusPill>
    </span>
  );
}
