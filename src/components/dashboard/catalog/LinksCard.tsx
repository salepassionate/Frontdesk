'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Check, GitCompareArrows, Plus, Sparkles, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Input, Select } from '@/components/ui/Field';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { formatPrice } from '@/lib/utils';
import type { CatalogItem } from './types';

// Item detail › Alternatives & pairings (db/catalog_schema.sql › catalog_item_links).
// The AI on Telegram offers the owner's own suggestions before its own guesses.

type LinkKind = 'cheaper' | 'similar' | 'pairs_with';
type ItemLink = { id: string; kind: LinkKind; note: string; related_id: string; title: string; status: string; from_price: number | null };
type Draft = { related_id: string; note: string; search: string };
type Suggestion = { id: string; title: string; price: number; reason: string };
type Suggestions = Record<LinkKind, Suggestion[]>;
const NO_SUGGESTIONS: Suggestions = { cheaper: [], similar: [], pairs_with: [] };

const GROUPS: { kind: LinkKind; title: string; empty: string }[] = [
  { kind: 'cheaper', title: 'Cheaper alternatives', empty: 'Offered when a customer finds this too expensive.' },
  { kind: 'similar', title: 'Similar scents', empty: 'Offered when this is out of stock or not quite right.' },
  { kind: 'pairs_with', title: 'Goes well with', empty: 'Body mists, gift boxes, layering oils…' },
];
const EMPTY: Draft = { related_id: '', note: '', search: '' };

export function LinksCard({ itemId, currency }: { itemId: string; currency: string }) {
  const toast = useToast();
  const [links, setLinks] = useState<ItemLink[] | null>(null);
  const [items, setItems] = useState<Pick<CatalogItem, 'id' | 'title' | 'category'>[]>([]);
  const [drafts, setDrafts] = useState<Record<LinkKind, Draft>>({ cheaper: EMPTY, similar: EMPTY, pairs_with: EMPTY });
  const [suggestions, setSuggestions] = useState<Suggestions>(NO_SUGGESTIONS);
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    try {
      const { links: list } = await api<{ links: ItemLink[] }>(`/api/catalog/${itemId}/links`);
      setLinks(list);
    } catch (issue) { toast.error(errorMessage(issue)); }
  }, [itemId, toast]);
  const loadSuggestions = useCallback(async () => {
    try {
      const { suggestions: found } = await api<{ suggestions: Suggestions }>(`/api/catalog/${itemId}/suggestions`);
      setSuggestions(found);
    } catch { setSuggestions(NO_SUGGESTIONS); }
  }, [itemId]);
  useEffect(() => { void load(); void loadSuggestions(); }, [load, loadSuggestions]);
  useEffect(() => {
    void api<{ items: CatalogItem[] }>('/api/catalog')
      .then(data => setItems(data.items.filter(item => item.id !== itemId).sort((a, b) => a.title.localeCompare(b.title))))
      .catch(() => setItems([]));
  }, [itemId]);

  const set = (kind: LinkKind, patch: Partial<Draft>) => setDrafts(current => ({ ...current, [kind]: { ...current[kind], ...patch } }));

  async function add(event: FormEvent, kind: LinkKind) {
    event.preventDefault();
    const draft = drafts[kind];
    if (!draft.related_id) { toast.error('Choose an item first.'); return; }
    setBusy(kind);
    try {
      await api(`/api/catalog/${itemId}/links`, { method: 'POST', body: { kind, related_id: draft.related_id, note: draft.note } });
      toast.success('Suggestion added');
      set(kind, EMPTY);
      await load();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(''); }
  }

  async function approve(kind: LinkKind, suggestion: Suggestion) {
    const key = `sugg:${kind}:${suggestion.id}`;
    setBusy(key);
    try {
      await api(`/api/catalog/${itemId}/links`, { method: 'POST', body: { kind, related_id: suggestion.id, note: suggestion.reason } });
      toast.success(`"${suggestion.title}" added`);
      await load();
      await loadSuggestions();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(''); }
  }

  const dismiss = (kind: LinkKind, id: string) => setDismissed(current => new Set(current).add(`${kind}:${id}`));

  async function remove(link: ItemLink) {
    setBusy(link.id);
    try {
      await api(`/api/catalog/${itemId}/links/${link.id}`, { method: 'DELETE' });
      toast.success(`"${link.title}" removed`);
      await load();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(''); }
  }

  const count = links?.length ?? 0;
  return (
    <Card className="pb-5">
      <CardHeader icon={GitCompareArrows} tint="teal" title="Alternatives & pairings"
        subtitle="Your AI suggests these first, e.g. when a customer says it's too expensive." />
      <div className="mt-4 space-y-5 px-5">
        {GROUPS.map(group => (
          <LinkGroup key={group.kind} {...group} currency={currency} busy={busy}
            links={links?.filter(link => link.kind === group.kind) ?? []} draft={drafts[group.kind]}
            options={items.filter(item => !links?.some(link => link.kind === group.kind && link.related_id === item.id))}
            suggested={suggestions[group.kind].filter(candidate => !dismissed.has(`${group.kind}:${candidate.id}`))}
            onDraft={patch => set(group.kind, patch)} onAdd={event => void add(event, group.kind)} onRemove={link => void remove(link)}
            onApprove={candidate => void approve(group.kind, candidate)} onDismiss={candidate => dismiss(group.kind, candidate.id)} />
        ))}
      </div>
      {links && count === 0 && items.length === 0 && <p className="mt-3 px-5 text-xs text-muted">Add more items to your catalog to link them here.</p>}
    </Card>
  );
}

function LinkGroup({ kind, title, empty, currency, links, options, suggested, draft, busy, onDraft, onAdd, onRemove, onApprove, onDismiss }: {
  kind: LinkKind; title: string; empty: string; currency: string; links: ItemLink[]; busy: string;
  options: Pick<CatalogItem, 'id' | 'title' | 'category'>[]; suggested: Suggestion[]; draft: Draft;
  onDraft: (patch: Partial<Draft>) => void; onAdd: (event: FormEvent) => void; onRemove: (link: ItemLink) => void;
  onApprove: (suggestion: Suggestion) => void; onDismiss: (suggestion: Suggestion) => void;
}) {
  const filtered = useMemo(() => {
    const term = draft.search.trim().toLowerCase();
    const matches = term ? options.filter(item => `${item.title} ${item.category}`.toLowerCase().includes(term)) : options;
    // Keep the chosen item selectable even when the search no longer matches it.
    const chosen = options.find(item => item.id === draft.related_id);
    return chosen && !matches.includes(chosen) ? [chosen, ...matches] : matches;
  }, [options, draft.search, draft.related_id]);

  return (
    <div className="space-y-2">
      <div className="label-caps">{title}</div>
      {links.length === 0 ? <p className="text-xs text-muted">{empty}</p> : (
        <ul className="space-y-1.5">
          {links.map(link => (
            <li key={link.id} className="flex items-center gap-3 rounded-xl border border-ink-700 bg-ink-850 px-3 py-2">
              <div className="min-w-0 flex-1">
                <Link href={`/dashboard/catalog/${link.related_id}`} className="block truncate text-sm text-white hover:underline">{link.title}</Link>
                {link.note && <div className="truncate text-xs text-muted">{link.note}</div>}
              </div>
              {link.status !== 'active' && <span className="text-[11px] text-orange-300">Not active</span>}
              {link.from_price != null && link.from_price > 0 && <span className="shrink-0 text-xs text-gray-300">from {formatPrice(link.from_price, currency)}</span>}
              <button type="button" onClick={() => onRemove(link)} disabled={busy === link.id} aria-label={`Remove ${link.title}`}
                className="rounded-lg p-1.5 text-brand/80 hover:bg-brand/10 hover:text-brand-bright disabled:opacity-40"><X className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      )}
      {suggested.length > 0 && (
        <ul className="space-y-1.5">
          {suggested.map(candidate => (
            <li key={candidate.id} className="flex items-center gap-3 rounded-xl border border-dashed border-brand/30 bg-brand/5 px-3 py-2">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-brand-bright" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm text-white">{candidate.title}</div>
                <div className="truncate text-xs text-muted">{candidate.reason || 'Suggested from your catalog'}</div>
              </div>
              {candidate.price > 0 && <span className="shrink-0 text-xs text-gray-300">{formatPrice(candidate.price, currency)}</span>}
              <button type="button" onClick={() => onApprove(candidate)} disabled={busy === `sugg:${kind}:${candidate.id}`}
                aria-label={`Approve ${candidate.title}`} className="rounded-lg p-1.5 text-green-400 hover:bg-green-500/10 disabled:opacity-40">
                <Check className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => onDismiss(candidate)} aria-label={`Dismiss ${candidate.title}`}
                className="rounded-lg p-1.5 text-gray-500 hover:bg-ink-700 hover:text-gray-300"><X className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      )}
      {options.length > 0 && (
        <form onSubmit={onAdd} className="grid gap-2 sm:grid-cols-2 [&>button]:justify-self-start">
          <Input value={draft.search} onChange={event => onDraft({ search: event.target.value })} placeholder="Search…" aria-label={`Search items for ${title}`} />
          <Select value={draft.related_id} onChange={event => onDraft({ related_id: event.target.value })} aria-label={`Item for ${title}`}>
            <option value="">{filtered.length ? 'Choose an item…' : 'No matching items'}</option>
            {filtered.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
          </Select>
          <Input value={draft.note} onChange={event => onDraft({ note: event.target.value })} maxLength={120}
            placeholder={kind === 'cheaper' ? 'Note, e.g. same vibe, half the price' : 'Note (optional)'} aria-label={`Note for ${title}`} />
          <Button type="submit" size="sm" variant="secondary" loading={busy === kind} disabled={!draft.related_id}>
            {busy !== kind && <Plus className="h-3.5 w-3.5" />} Add
          </Button>
        </form>
      )}
    </div>
  );
}
