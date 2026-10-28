'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Beaker, Check, Droplet, FlaskConical, Gift, MapPin, Package, Plus, Puzzle, Store, Trash2, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Field, Input } from '@/components/ui/Field';
import { PageSkeleton } from '@/components/ui/Feedback';
import { Modal } from '@/components/ui/Modal';
import { Toggle } from '@/components/ui/Toggle';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';
import { MAX_BRANCHES, MODULE_INFO, SHOP_MODULES, type ShopModule } from '@/constants/shop-modules';

// Settings › Modules (db/modules.sql): optional shop features. The AI only uses a
// module while it is on; switching one off keeps its data (branches, tiers…).

type ModuleSettings = { modules: ShopModule[]; gift_wrap_fee: number };

const MODULE_ICONS: Record<ShopModule, LucideIcon> = {
  measured_oils: FlaskConical,
  samples: Droplet,
  gift_wrap: Gift,
  branches: Store,
  wholesale: Package,
  custom_blends: Beaker,
};

export function ModulesTab({ currency }: { currency: string }) {
  const toast = useToast();
  const [settings, setSettings] = useState<ModuleSettings | null>(null);
  const [fee, setFee] = useState('0');
  const [busy, setBusy] = useState('');

  useEffect(() => {
    api<ModuleSettings>('/api/settings/modules').then(loaded => {
      setSettings(loaded);
      setFee(String(loaded.gift_wrap_fee));
    }).catch(issue => toast.error(errorMessage(issue)));
  }, [toast]);

  if (!settings) return <PageSkeleton />;

  async function save(body: Partial<ModuleSettings> | { gift_wrap_fee: string }, success: string, key: string) {
    setBusy(key);
    try {
      const saved = await api<ModuleSettings>('/api/settings/modules', { method: 'PATCH', body });
      setSettings(saved);
      setFee(String(saved.gift_wrap_fee));
      toast.success(success);
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(''); }
  }

  function toggle(module: ShopModule, on: boolean) {
    if (!settings) return;
    const modules = on ? [...settings.modules, module] : settings.modules.filter(entry => entry !== module);
    void save({ modules }, `${MODULE_INFO[module].name} ${on ? 'on' : 'off'}`, module);
  }

  function saveFee(event: FormEvent) {
    event.preventDefault();
    void save({ gift_wrap_fee: fee }, 'Gift wrap fee saved', 'fee');
  }

  return (
    <div className="space-y-4">
      <Card className="pb-5">
        <CardHeader icon={Puzzle} tint="purple" title="Shop modules"
          subtitle="Switch on what your shop offers. Your AI only talks about a module while it is on." />
      </Card>
      {SHOP_MODULES.map(module => {
        const on = settings.modules.includes(module);
        const info = MODULE_INFO[module];
        const Icon = MODULE_ICONS[module];
        return (
          <Card key={module} className={cn('p-5', !on && 'opacity-90')}>
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand/15 text-brand-bright"><Icon className="h-4 w-4" /></span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-white">{info.name}</div>
                <p className="mt-0.5 text-xs text-muted">{info.description}</p>
              </div>
              <Toggle checked={on} disabled={busy === module} onChange={value => toggle(module, value)} label={info.name} />
            </div>
            {on && module === 'gift_wrap' && (
              <form onSubmit={saveFee} className="mt-4 flex flex-wrap items-end gap-3 border-t border-ink-700 pt-4">
                <Field label={`Gift wrap fee (${currency})`} hint="0 = free gift wrapping." className="w-48">
                  <Input type="number" min={0} step="0.01" value={fee} onChange={event => setFee(event.target.value)} required />
                </Field>
                {fee !== String(settings.gift_wrap_fee) && (
                  <Button type="submit" size="sm" loading={busy === 'fee'} className="mb-6">{busy !== 'fee' && <Check className="h-3.5 w-3.5" />} Save fee</Button>
                )}
              </form>
            )}
            {on && module === 'branches' && <BranchesEditor />}
            {on && module === 'wholesale' && (
              <p className="mt-4 border-t border-ink-700 pt-4 text-xs text-gray-400">Set wholesale prices per size in Catalog › item › Sizes &amp; stock.</p>
            )}
            {on && module === 'custom_blends' && (
              <p className="mt-4 border-t border-ink-700 pt-4 text-xs text-gray-400">Requests appear in Orders › Custom blends, where you send the buyer a quote.</p>
            )}
            {on && module === 'measured_oils' && (
              <p className="mt-4 border-t border-ink-700 pt-4 text-xs text-gray-400">In Catalog › item › Sizes &amp; stock, choose how each size is sold: bottle, ml, tola or gram.</p>
            )}
            {on && module === 'samples' && (
              <p className="mt-4 border-t border-ink-700 pt-4 text-xs text-gray-400">In Catalog › item › Sizes &amp; stock, tick &quot;Sample / decant&quot; on the small sizes.</p>
            )}
          </Card>
        );
      })}
    </div>
  );
}

type Branch = { id: string; name: string; address: string; phone: string; hours: string; map_url: string; is_active: boolean; sort_order: number };
type Draft = Omit<Branch, 'id' | 'sort_order'>;

const EMPTY: Draft = { name: '', address: '', phone: '', hours: '', map_url: '', is_active: true };
const toDraft = ({ name, address, phone, hours, map_url, is_active }: Branch): Draft => ({ name, address, phone, hours, map_url, is_active });

/** Branches module: the shops buyers can collect from. */
function BranchesEditor() {
  const toast = useToast();
  const [branches, setBranches] = useState<Branch[] | null>(null);
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft } | null>(null);
  const [deleting, setDeleting] = useState<Branch | null>(null);
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    try { setBranches((await api<{ branches: Branch[] }>('/api/branches')).branches); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }, [toast]);
  useEffect(() => { void load(); }, [load]);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    setBusy('save');
    try {
      if (editing.id) await api(`/api/branches/${editing.id}`, { method: 'PATCH', body: editing.draft });
      else await api('/api/branches', { method: 'POST', body: editing.draft });
      toast.success(editing.id ? 'Branch saved' : `Branch "${editing.draft.name.trim()}" added`);
      setEditing(null);
      await load();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(''); }
  }

  async function patch(branch: Branch, body: object, success?: string) {
    setBusy(branch.id);
    try {
      await api(`/api/branches/${branch.id}`, { method: 'PATCH', body });
      if (success) toast.success(success);
      await load();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(''); }
  }

  async function remove(branch: Branch) {
    setDeleting(null);
    try {
      await api(`/api/branches/${branch.id}`, { method: 'DELETE' });
      toast.success(`Branch "${branch.name}" deleted`);
      await load();
    } catch (issue) { toast.error(errorMessage(issue)); }
  }

  const set = (patchDraft: Partial<Draft>) => setEditing(current => current && { ...current, draft: { ...current.draft, ...patchDraft } });

  return (
    <div className="mt-4 space-y-2 border-t border-ink-700 pt-4">
      {branches === null ? <p className="text-xs text-muted">Loading branches…</p> : branches.length === 0 && (
        <p className="text-xs text-muted">No branches yet. Add each shop buyers can collect from.</p>
      )}
      {branches?.map((branch, index) => (
        <div key={branch.id} className={cn('flex flex-wrap items-center gap-3 rounded-lg bg-ink-850 px-3 py-2', !branch.is_active && 'opacity-60')}>
          <MapPin className="h-4 w-4 shrink-0 text-gray-500" />
          <div className="min-w-[160px] flex-1 text-sm">
            <div className="font-medium text-gray-100">{branch.name}</div>
            <div className="text-xs text-gray-400">{[branch.address, branch.phone, branch.hours].filter(Boolean).join(' · ') || 'No details yet'}</div>
          </div>
          <Toggle checked={branch.is_active} disabled={busy === branch.id} label={`${branch.name} open`}
            onChange={value => void patch(branch, { is_active: value }, value ? 'Branch shown to buyers' : 'Branch hidden from buyers')} />
          <div className="flex items-center gap-0.5">
            <button type="button" disabled={index === 0 || Boolean(busy)} onClick={() => void patch(branch, { move: 'up' })} aria-label={`Move ${branch.name} up`}
              className="rounded-lg p-1.5 text-gray-400 hover:bg-ink-700 hover:text-white disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button>
            <button type="button" disabled={index === branches.length - 1 || Boolean(busy)} onClick={() => void patch(branch, { move: 'down' })} aria-label={`Move ${branch.name} down`}
              className="rounded-lg p-1.5 text-gray-400 hover:bg-ink-700 hover:text-white disabled:opacity-30"><ArrowDown className="h-4 w-4" /></button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setEditing({ id: branch.id, draft: toDraft(branch) })}>Edit</Button>
            <button type="button" onClick={() => setDeleting(branch)} aria-label={`Delete ${branch.name}`}
              className="rounded-lg p-1.5 text-brand/80 hover:bg-brand/10 hover:text-brand-bright"><Trash2 className="h-4 w-4" /></button>
          </div>
        </div>
      ))}
      {branches && branches.length < MAX_BRANCHES && (
        <Button type="button" size="sm" variant="secondary" onClick={() => setEditing({ id: null, draft: EMPTY })}><Plus className="h-3.5 w-3.5" /> Add branch</Button>
      )}

      {editing && (
        <Modal open onClose={() => setEditing(null)} title={editing.id ? 'Edit branch' : 'Add branch'} subtitle="Your AI tells buyers these details when they choose where to collect."
          footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button type="submit" form="branch-form" loading={busy === 'save'}>Save branch</Button></>}>
          <form id="branch-form" onSubmit={save} className="grid gap-4 md:grid-cols-2">
            <Field label="Name"><Input value={editing.draft.name} onChange={event => set({ name: event.target.value })} maxLength={80} required placeholder="e.g. Bole branch" /></Field>
            <Field label="Phone"><Input value={editing.draft.phone} onChange={event => set({ phone: event.target.value })} maxLength={40} placeholder="09…" /></Field>
            <Field label="Address" className="md:col-span-2"><Input value={editing.draft.address} onChange={event => set({ address: event.target.value })} maxLength={200} placeholder="e.g. Bole Medhanialem, Edna Mall ground floor" /></Field>
            <Field label="Opening hours"><Input value={editing.draft.hours} onChange={event => set({ hours: event.target.value })} maxLength={120} placeholder="e.g. Mon–Sat 9:00–20:00" /></Field>
            <Field label="Map link (optional)"><Input type="url" value={editing.draft.map_url} onChange={event => set({ map_url: event.target.value })} maxLength={500} placeholder="https://maps.google.com/…" /></Field>
          </form>
        </Modal>
      )}
      <Modal open={Boolean(deleting)} onClose={() => setDeleting(null)} size="sm" title="Delete branch?"
        subtitle={deleting ? `"${deleting.name}" will no longer be offered for pickup.` : ''}
        footer={<><Button variant="ghost" onClick={() => setDeleting(null)}>Cancel</Button><Button variant="danger" onClick={() => deleting && void remove(deleting)}>Delete</Button></>}>
        <p className="text-sm text-gray-400">Past orders keep working. To stop offering it for a while, turn it off instead.</p>
      </Modal>
    </div>
  );
}
