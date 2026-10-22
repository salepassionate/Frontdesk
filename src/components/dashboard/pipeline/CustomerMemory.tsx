'use client';

import { useState } from 'react';
import { Brain } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { timeAgo } from '@/lib/dates';
import { formatPrice } from '@/lib/utils';
import type { CustomerMemory as Memory } from '@/lib/pipeline';

// Pipeline card › What the AI remembers: the profile the Telegram worker keeps
// for this buyer's chat (db/catalog_schema.sql › customer_memories).

const INTENTS: Record<string, string> = {
  exploring: 'Exploring', comparing: 'Comparing', budget: 'Budget-conscious', gift: 'Gift shopping',
  ready_to_buy: 'Ready to buy', returning: 'Returning customer', complaint: 'Complaint',
};

const list = (value: unknown) => (Array.isArray(value) ? value.map(item => String(item ?? '').trim()).filter(Boolean) : []);

function Chips({ label, items, tone = 'bg-ink-750 text-gray-200' }: { label: string; items: string[]; tone?: string }) {
  if (!items.length) return null;
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wide text-gray-500">{label}</div>
      <div className="mt-1 flex flex-wrap gap-1">{items.map(item => <span key={item} className={`rounded-full px-2 py-0.5 text-xs ${tone}`}>{item}</span>)}</div>
    </div>
  );
}

export function CustomerMemory({ memory, telegramLinked, currency, onForget }: {
  memory: Memory | null; telegramLinked: boolean; currency: string; onForget: () => Promise<void>;
}) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!telegramLinked) return null;
  if (!memory) return <p className="mb-4 text-xs text-muted">Your AI hasn&apos;t learned anything about this buyer from Telegram yet.</p>;

  const profile = memory.profile ?? {};
  const budget = Number(profile.budget_max);
  const rejected = (Array.isArray(profile.rejected) ? profile.rejected : [])
    .map(entry => [String(entry?.product ?? '').trim(), String(entry?.reason ?? '').trim()]).filter(([product]) => product);
  const lines: [string, string][] = [];
  if (memory.intent && INTENTS[memory.intent]) lines.push(['Right now', INTENTS[memory.intent]]);
  if (Number.isFinite(budget) && budget > 0) lines.push(['Budget', `up to ${formatPrice(budget, currency)}`]);
  else if (typeof profile.budget_max === 'string' && profile.budget_max.trim()) lines.push(['Budget', profile.budget_max.trim()]);
  if (typeof profile.for_whom === 'string' && profile.for_whom.trim()) lines.push(['For', profile.for_whom.trim()]);

  async function forget() {
    setBusy(true);
    try { await onForget(); setConfirming(false); }
    finally { setBusy(false); }
  }

  return (
    <div className="mb-4 rounded-xl border border-violet-500/30 bg-violet-500/5 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-violet-300"><Brain className="h-3.5 w-3.5" /> What the AI remembers</div>
        {!confirming && <button type="button" onClick={() => setConfirming(true)} className="text-xs text-gray-400 hover:text-crimson-bright">Forget</button>}
      </div>
      {confirming && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-crimson/30 bg-crimson/5 p-2 text-xs text-gray-300">
          <span className="flex-1">Forget everything the AI learned about this buyer? The chat history stays.</span>
          <Button size="sm" variant="ghost" onClick={() => setConfirming(false)} disabled={busy}>Cancel</Button>
          <Button size="sm" variant="danger" loading={busy} onClick={() => void forget()}>Forget</Button>
        </div>
      )}
      <div className="space-y-2.5">
        {memory.summary && <p className="text-sm text-gray-200">{memory.summary}</p>}
        {lines.length > 0 && (
          <dl className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
            {lines.map(([label, value]) => <div key={label}><dt className="inline text-gray-500">{label}: </dt><dd className="inline text-gray-100">{value}</dd></div>)}
          </dl>
        )}
        <Chips label="Occasions" items={list(profile.occasions)} />
        <Chips label="Likes" items={list(profile.likes)} tone="bg-green-500/10 text-green-300" />
        <Chips label="Dislikes" items={list(profile.dislikes)} tone="bg-orange-500/10 text-orange-300" />
        <Chips label="Interested in" items={list(profile.interested_in)} tone="bg-sky-500/10 text-sky-300" />
        {rejected.length > 0 && (
          <div>
            <div className="text-[11px] uppercase tracking-wide text-gray-500">Turned down</div>
            <ul className="mt-1 space-y-0.5 text-xs text-gray-300">
              {rejected.map(([product, reason], index) => <li key={index}><span className="text-gray-100">{product}</span>{reason && <span className="text-gray-400"> — {reason}</span>}</li>)}
            </ul>
          </div>
        )}
        <Chips label="Bought" items={list(profile.purchased)} tone="bg-crimson/15 text-crimson-bright" />
        <Chips label="Concerns" items={list(profile.concerns)} />
        {list(profile.personal_notes).length > 0 && (
          <div>
            <div className="text-[11px] uppercase tracking-wide text-gray-500">Notes</div>
            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-gray-300">{list(profile.personal_notes).map(note => <li key={note}>{note}</li>)}</ul>
          </div>
        )}
        <div className="text-[11px] text-muted">Updated {timeAgo(memory.updated_at)}{memory.messages_seen ? ` · ${memory.messages_seen} messages read` : ''}</div>
      </div>
    </div>
  );
}
