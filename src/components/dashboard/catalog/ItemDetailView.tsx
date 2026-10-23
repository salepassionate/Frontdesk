'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Bot, Copy, ExternalLink, Eye, EyeOff, ImagePlus, LayoutGrid, Pencil, Sparkles, Star, Tag, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageSkeleton } from '@/components/ui/Feedback';
import { Modal } from '@/components/ui/Modal';
import { StatusPill } from '@/components/ui/StatusPill';
import { Toggle } from '@/components/ui/Toggle';
import { useToast } from '@/components/ui/Toast';
import { useDashboard } from '@/components/dashboard/DashboardContext';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { cn, formatServicePrice } from '@/lib/utils';
import { ItemForm, PhotoPicker } from './ItemForm';
import { LinksCard } from './LinksCard';
import { PromotionsCard } from './PromotionsCard';
import { VariantsCard } from './VariantsCard';
import { attributeValue, isAttributeRow, profileTitle, splitMulti, useAttributeSets } from './attributes';
import { HIGHLIGHTS, ITEM_STATUSES, PRICE_TYPE_LABELS, capitalize, typeLabel, type CatalogItem, type ItemDraft, type ItemStatus } from './types';

/** Item Detail (APP_SPEC C5): gallery, description, features, details, status, AI agent, Edit modal. */
export function ItemDetailView({ id }: { id: string }) {
  const toast = useToast();
  const router = useRouter();
  const { business } = useDashboard();
  const canEdit = business?.role !== 'sales';
  const industry = business?.industry_id ?? 'other';
  const currency = business?.currency ?? 'USD';
  const [item, setItem] = useState<CatalogItem | null>(null);
  const [agents, setAgents] = useState<{ id: string; name: string; is_active: boolean }[]>([]);
  const [editing, setEditing] = useState<ItemDraft | null>(null);
  const [addingPhotos, setAddingPhotos] = useState(false);
  const [photos, setPhotos] = useState<{ images: string[]; captions: Record<string, string> }>({ images: [], captions: {} });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const { all: allAttributes, shown: attributes } = useAttributeSets();

  const load = useCallback(async () => {
    try {
      const [{ item: loaded }, { agents: list }] = await Promise.all([
        api<{ item: CatalogItem }>(`/api/catalog/${id}`),
        // Salespeople can't read agents; the item still opens without them.
        api<{ agents: { id: string; name: string; is_active: boolean }[] }>('/api/agents').catch(() => ({ agents: [] })),
      ]);
      setItem(loaded);
      setAgents(list);
    } catch (issue) { toast.error(errorMessage(issue)); }
  }, [id, toast]);
  useEffect(() => { void load(); }, [load]);

  async function patch(body: Partial<CatalogItem>, success: string) {
    setItem(current => current && { ...current, ...body });
    try { await api(`/api/catalog/${id}`, { method: 'PATCH', body }); toast.success(success); }
    catch (issue) { toast.error(errorMessage(issue)); await load(); }
  }

  async function save(draft: ItemDraft, success = 'Item updated') {
    setBusy(true);
    try { await api(`/api/catalog/${id}`, { method: 'PUT', body: draft }); toast.success(success); setEditing(null); setAddingPhotos(false); await load(); }
    catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  async function remove() {
    try { await api(`/api/catalog/${id}`, { method: 'DELETE' }); toast.success('Item deleted'); router.push('/dashboard/catalog'); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }

  if (!item) return <PageSkeleton />;
  // Extra fields (id, timestamps) are ignored by the API.
  const draft: ItemDraft = { ...item };
  // Items without a dedicated agent are answered by the business's first active agent.
  const agent = agents.find(entry => entry.id === item.agent_id) ?? agents.find(entry => entry.is_active);
  const profile = attributes.map(attribute => ({ attribute, value: attributeValue(item.details, attribute).trim() })).filter(entry => entry.value);
  const otherDetails = item.details.filter(row => row.value && !isAttributeRow(allAttributes, row));
  const thumbs = [...item.images.slice(1, 5), ...Array(Math.max(0, 4 - item.images.slice(1, 5).length)).fill(null)] as (string | null)[];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2 text-sm">
          <Link href="/dashboard/catalog" className="inline-flex items-center gap-1 text-crimson-bright hover:underline"><ArrowLeft className="h-4 w-4" /> Catalog</Link>
          <span className="text-gray-600">/</span><span className="truncate text-gray-300">{item.title}</span>
        </div>
        {canEdit && <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => setEditing(draft)}><Pencil className="h-4 w-4" /> Edit</Button>
          <Button size="sm" variant="secondary" onClick={() => void patch({ visible_to_ai: !item.visible_to_ai }, item.visible_to_ai ? 'Item deactivated' : 'Item activated')}>
            {item.visible_to_ai ? <><Eye className="h-4 w-4" /> Active</> : <><EyeOff className="h-4 w-4" /> Inactive</>}
          </Button>
          <Button size="sm" className="bg-none bg-crimson" onClick={() => setConfirmDelete(true)}><Trash2 className="h-4 w-4" /> Delete</Button>
        </div>}
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5">
          <Card className="p-4">
            <div className="grid gap-3 sm:grid-cols-[3fr_2fr]">
              <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-ink-850">
                {item.images[0]
                  // eslint-disable-next-line @next/next/no-img-element -- local uploads
                  ? <img src={item.images[0]} alt={item.title} className="h-full w-full object-cover" />
                  : <div className="flex h-full items-center justify-center text-gray-600"><LayoutGrid className="h-10 w-10" /></div>}
                <div className="absolute left-3 top-3 flex gap-2">
                  <StatusPill status={item.status} dot className="bg-black/60" />
                  {item.is_featured && <StatusPill tone="amber" className="bg-black/60"><Star className="h-3 w-3" /> Featured</StatusPill>}
                  {item.highlight && <StatusPill tone={HIGHLIGHTS[item.highlight].tone} className="bg-black/60">{HIGHLIGHTS[item.highlight].label}</StatusPill>}
                </div>
                <span className="absolute bottom-3 left-3 rounded-full bg-black/60 px-2.5 py-0.5 text-xs text-white">{typeLabel(industry, item.item_type)}</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {thumbs.map((url, index) => (
                  <div key={index} className="flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-ink-850 text-gray-700">
                    {/* eslint-disable-next-line @next/next/no-img-element -- local uploads */}
                    {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : <LayoutGrid className="h-6 w-6" />}
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
              <span>🖼 {item.images.length} photos · First photo is the cover</span>
              {canEdit && <Button size="sm" variant="ghost" onClick={() => { setPhotos({ images: item.images, captions: item.photo_captions ?? {} }); setAddingPhotos(true); }}><ImagePlus className="h-4 w-4" /> Photos & Captions</Button>}
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="text-xl font-bold text-white">{item.title}</h2>
            {item.category && <div className="mt-1 flex items-center gap-1 text-sm text-muted"><Tag className="h-3.5 w-3.5" />{item.category}</div>}
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-crimson-bright">{formatServicePrice(item.price_type, item.price, item.price_max, currency)}</span>
              <span className="text-xs text-muted">{PRICE_TYPE_LABELS[item.price_type]}</span>
            </div>
          </Card>

          <VariantsCard itemId={item.id} currency={currency} />
          <PromotionsCard itemId={item.id} currency={currency} canEdit={canEdit} />

          <Card className="p-5">
            <h3 className="label-caps mb-2">Description</h3>
            <p className="whitespace-pre-wrap text-sm text-gray-300">{item.description || 'No description yet.'}</p>
          </Card>

          {item.features.length > 0 && (
            <Card className="p-5">
              <h3 className="label-caps mb-3">Features &amp; Highlights</h3>
              <div className="flex flex-wrap gap-2">{item.features.map(feature => <span key={feature} className="rounded-full bg-crimson/15 px-3 py-1 text-xs text-crimson-bright">✓ {feature}</span>)}</div>
            </Card>
          )}

          {profile.length > 0 && (
            <Card className="p-5">
              <h3 className="label-caps mb-3">{profileTitle(industry)}</h3>
              <dl className="grid gap-4 sm:grid-cols-2">
                {profile.map(({ attribute, value }) => (
                  <div key={attribute.id}>
                    <dt className="text-[11px] uppercase tracking-wide text-gray-500">{attribute.label}</dt>
                    <dd className="mt-0.5 text-sm text-gray-100">
                      {attribute.kind === 'multi'
                        ? <span className="flex flex-wrap gap-1.5">{splitMulti(value).map(part => <span key={part} className="rounded-full bg-ink-750 px-2.5 py-0.5 text-xs text-gray-200">{part}</span>)}</span>
                        : value}
                    </dd>
                  </div>
                ))}
              </dl>
            </Card>
          )}

          {otherDetails.length > 0 && (
            <Card className="p-5">
              <h3 className="label-caps mb-3">Details</h3>
              <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {otherDetails.map(row => (
                  <div key={row.key}><dt className="text-[11px] uppercase tracking-wide text-gray-500">{row.key}</dt><dd className="text-sm text-gray-100">{row.value}</dd></div>
                ))}
              </dl>
            </Card>
          )}

          <LinksCard itemId={item.id} currency={currency} />

          <div className={cn('flex items-start gap-3 rounded-card border p-4 text-sm',
            item.visible_to_ai && item.status === 'active' ? 'border-green-500/30 bg-green-500/5' : 'border-orange-500/30 bg-orange-500/5')}>
            <Sparkles className={cn('mt-0.5 h-4 w-4 shrink-0', item.visible_to_ai && item.status === 'active' ? 'text-green-400' : 'text-orange-400')} />
            {item.visible_to_ai && item.status === 'active' ? (
              <div><div className="font-medium text-white">This item is active and visible to your AI agents</div>
                <div className="text-muted">When clients call, the AI will mention this item including its price and features.</div></div>
            ) : (
              <div><div className="font-medium text-white">Your AI agents won&apos;t mention this item</div>
                <div className="text-muted">Set the status to Active and turn on &quot;Visible to AI Agent&quot; to include it in calls.</div></div>
            )}
          </div>
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <h3 className="label-caps mb-3">Status</h3>
            <div className="space-y-1.5">
              {ITEM_STATUSES.map(status => (
                <label key={status} className={cn('flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm', item.status === status ? 'bg-crimson/10 text-white' : 'text-gray-300 hover:bg-ink-750')}>
                  <input type="radio" name="status" checked={item.status === status} className="accent-[#dc2626]"
                    onChange={() => void patch({ status: status as ItemStatus }, `Status set to ${status}`)} />
                  {capitalize(status)}
                </label>
              ))}
            </div>
            <div className="mt-4 flex items-center justify-between gap-3 border-t border-ink-700 pt-4">
              <div><div className="text-sm text-white">Visible to AI Agent</div><div className="text-xs text-muted">AI uses this item when answering client calls</div></div>
              <Toggle checked={item.visible_to_ai} onChange={value => void patch({ visible_to_ai: value }, value ? 'Item activated' : 'Item deactivated')} label="Visible to AI Agent" />
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="label-caps mb-3">Item Details</h3>
            <dl className="space-y-2 text-sm">
              {[['Type', typeLabel(industry, item.item_type)], ['Category', item.category || '—'], ['Price Type', PRICE_TYPE_LABELS[item.price_type]],
                ['Storefront', item.storefront_enabled ? 'Visible' : 'Hidden'], ['Deposit', item.deposit_amount ? formatServicePrice('fixed', item.deposit_amount, null, currency) : '—'],
                ['Created', new Date(item.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })]].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-3"><dt className="text-muted">{label}</dt><dd className="text-right text-gray-100">{value}</dd></div>
              ))}
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted">Item ID</dt>
                <dd className="flex items-center gap-1 font-mono text-[11px] text-gray-300">{item.id.slice(0, 8)}…
                  <button onClick={() => void navigator.clipboard.writeText(item.id).then(() => toast.success('Item ID copied'))} aria-label="Copy item ID" className="rounded p-1 hover:bg-ink-700"><Copy className="h-3 w-3" /></button>
                </dd>
              </div>
            </dl>
          </Card>

          <Card className="p-5">
            <h3 className="label-caps mb-1">AI Agent</h3>
            <p className="mb-3 text-xs text-muted">The dedicated AI agent that answers calls about this item</p>
            {agent ? (
              <Link href={`/dashboard/agents/${agent.id}`} className="flex items-center gap-3 rounded-xl border border-ink-700 bg-ink-850 p-3 hover:border-crimson/40">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-crimson/15 text-crimson-bright"><Bot className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-white">{agent.name}</div>
                  <div className={cn('text-xs', agent.is_active ? 'text-green-400' : 'text-gray-500')}>{agent.is_active ? '● Live · Handling calls' : 'Inactive'}</div>
                </div>
                <ExternalLink className="h-4 w-4 text-gray-500" />
              </Link>
            ) : <p className="text-sm text-gray-400">No AI agent yet — <Link href="/dashboard/agents" className="text-crimson-bright hover:underline">create one</Link>.</p>}
          </Card>
        </div>
      </div>

      {editing && (
        <Modal open onClose={() => setEditing(null)} size="xl" title={`Edit: ${item.title}`}
          footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button loading={busy} onClick={() => void save(editing)}>Save Changes</Button></>}>
          <ItemForm value={editing} onChange={setEditing} />
        </Modal>
      )}
      {addingPhotos && (
        <Modal open onClose={() => setAddingPhotos(false)} size="lg" title="Photos & Captions" subtitle="First photo is the cover · your AI narrates the captions"
          footer={<><Button variant="ghost" onClick={() => setAddingPhotos(false)}>Cancel</Button><Button loading={busy} onClick={() => void save({ ...draft, images: photos.images, photo_captions: photos.captions }, 'Photos updated')}>Save</Button></>}>
          <PhotoPicker images={photos.images} captions={photos.captions} title={item.title} onChange={(images, captions) => setPhotos({ images, captions })} />
        </Modal>
      )}
      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} size="sm" title="Delete item?" subtitle={`"${item.title}" will be removed from your catalog, storefront and AI agent.`}
        footer={<><Button variant="ghost" onClick={() => setConfirmDelete(false)}>Cancel</Button><Button variant="danger" onClick={() => void remove()}>Delete</Button></>}>
        <p className="text-sm text-gray-400">Its inquiries and deposit bookings are deleted too; past orders are kept. This can&apos;t be undone.</p>
      </Modal>
    </div>
  );
}
