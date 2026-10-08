'use client';

import { useCallback, useEffect, useMemo, useState, type DragEvent } from 'react';
import { Check, CheckCircle2, ChevronDown, ClipboardList, GripVertical, Pencil, Plus, Search, Sparkles, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { EmptyState, PageSkeleton } from '@/components/ui/Feedback';
import { useToast } from '@/components/ui/Toast';
import { useDashboard } from '@/components/dashboard/DashboardContext';
import { api } from '@/lib/api';
import { cn, formatServicePrice } from '@/lib/utils';
import { errorMessage } from '@/lib/errors';
import { SERVICE_TEMPLATES } from '@/constants/presets';
import type { IndustryId } from '@/constants';
import { ServiceModal, type Service, type ServiceDraft } from './ServiceModal';

// Services page (docs/APP_SPEC.md C15): the business's services + the industry Service Catalog.
const NO_TEMPLATES: never[] = [];
export function ServicesView() {
  const toast = useToast();
  const { business } = useDashboard();
  const currency = business?.currency ?? 'USD';
  const [services, setServices] = useState<Service[] | null>(null);
  const [editing, setEditing] = useState<Service | 'new' | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setServices((await api<{ services: Service[] }>('/api/services')).services); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }, [toast]);
  useEffect(() => { void load(); }, [load]);

  async function save(draft: ServiceDraft) {
    try {
      if (editing === 'new') await api('/api/services', { method: 'POST', body: draft });
      else if (editing) await api(`/api/services/${editing.id}`, { method: 'PUT', body: draft });
      toast.success(editing === 'new' ? 'Service added' : 'Service updated');
      setEditing(null);
      await load();
    } catch (issue) { toast.error(errorMessage(issue)); }
  }

  async function remove(service: Service) {
    setServices(list => list?.filter(item => item.id !== service.id) ?? null);
    try { await api(`/api/services/${service.id}`, { method: 'DELETE' }); toast.success('Service deleted'); }
    catch (issue) { toast.error(errorMessage(issue)); await load(); }
  }

  function onDragOver(event: DragEvent, overId: string) {
    event.preventDefault();
    if (!services || !dragId || dragId === overId) return;
    const from = services.findIndex(item => item.id === dragId);
    const to = services.findIndex(item => item.id === overId);
    const next = [...services];
    next.splice(to, 0, next.splice(from, 1)[0]);
    setServices(next);
  }

  async function onDrop() {
    setDragId(null);
    if (!services) return;
    try { await api('/api/services/reorder', { method: 'POST', body: { ids: services.map(item => item.id) } }); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }

  if (!services) return <PageSkeleton />;

  return (
    <div className="space-y-5">
      <Card className="pb-2">
        <CardHeader icon={ClipboardList} title="Services" subtitle={`${services.length} services in your catalog`}
          action={<Button size="sm" onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> Custom Service</Button>} />
        {services.length === 0 ? (
          <EmptyState icon={ClipboardList} title="No services yet" description="Add services from the catalog below or create a custom one. Your AI uses them to answer questions and book appointments." />
        ) : (
          <ul className="mt-4 divide-y divide-ink-700">
            {services.map(service => (
              <li key={service.id} draggable onDragStart={() => setDragId(service.id)} onDragOver={event => onDragOver(event, service.id)}
                onDragEnd={() => void onDrop()}
                className={cn('group flex items-center gap-3 px-5 py-3.5 transition hover:bg-ink-750/50', dragId === service.id && 'opacity-50')}>
                <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-gray-600" />
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-ink-750 text-gray-400"><ClipboardList className="h-4 w-4" /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold text-white">{service.name}</span>
                    {!service.is_active && <span className="rounded-full bg-gray-500/15 px-2 text-[10px] text-gray-400">Inactive</span>}
                  </div>
                  <div className="text-xs text-muted">{service.duration_minutes} min · {formatServicePrice(service.price_type, service.price, service.price_max, currency)}</div>
                  {service.description && <div className="truncate text-xs text-gray-500">{service.description}</div>}
                </div>
                <button onClick={() => setEditing(service)} aria-label={`Edit ${service.name}`} className="rounded-lg p-2 text-gray-500 hover:bg-ink-700 hover:text-white"><Pencil className="h-4 w-4" /></button>
                <button onClick={() => void remove(service)} aria-label={`Delete ${service.name}`} className="rounded-lg p-2 text-crimson/80 hover:bg-crimson/10 hover:text-crimson-bright"><Trash2 className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <ServiceCatalog industry={(business?.industry_id ?? 'other') as IndustryId} added={new Set(services.map(item => item.template_key).filter(Boolean))}
        currency={currency} onAdded={load} />
      {editing && <ServiceModal service={editing} onClose={() => setEditing(null)} onSave={save} />}
    </div>
  );
}

function ServiceCatalog({ industry, added, currency, onAdded }: {
  industry: IndustryId; added: Set<string>; currency: string; onAdded: () => Promise<void>;
}) {
  const toast = useToast();
  const templates = SERVICE_TEMPLATES[industry] ?? NO_TEMPLATES;
  const [open, setOpen] = useState(true);
  const [search, setSearch] = useState('');
  const [specialty, setSpecialty] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  const specialties = useMemo(() => {
    const counts = new Map<string, number>();
    for (const template of templates) counts.set(template.specialty, (counts.get(template.specialty) ?? 0) + 1);
    return [...counts.entries()];
  }, [templates]);

  const term = search.trim().toLowerCase();
  const visible = templates.filter(template => (!specialty || template.specialty === specialty)
    && (!term || `${template.name} ${template.description}`.toLowerCase().includes(term)));
  const groups = specialties.map(([name]) => ({ name, items: visible.filter(template => template.specialty === name) })).filter(group => group.items.length);

  function toggle(key: string) {
    if (added.has(key)) return;
    setSelected(current => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  }

  function toggleGroup(keys: string[]) {
    const available = keys.filter(key => !added.has(key));
    const all = available.every(key => selected.has(key));
    setSelected(current => {
      const next = new Set(current);
      for (const key of available) { if (all) next.delete(key); else next.add(key); }
      return next;
    });
  }

  async function addSelected() {
    setBusy(true);
    try {
      const { added: count } = await api<{ added: number }>('/api/services/templates', { method: 'POST', body: { keys: [...selected] } });
      toast.success(`${count} service${count === 1 ? '' : 's'} added`);
      setSelected(new Set());
      await onAdded();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  if (!templates.length) return null;

  return (
    <Card className="pb-5">
      <CardHeader icon={Sparkles} title="Service Catalog" subtitle={`${templates.length} services across ${specialties.length} specialties — click to add`}
        action={
          <div className="flex items-center gap-2">
            {selected.size > 0 && <>
              <button onClick={() => setSelected(new Set())} className="text-xs text-gray-400 hover:text-white">Clear selection</button>
              <Button size="sm" loading={busy} onClick={() => void addSelected()}>Add {selected.size} Selected</Button>
            </>}
            <button onClick={() => setOpen(!open)} aria-label={open ? 'Collapse' : 'Expand'} className="rounded-lg p-1.5 text-gray-400 hover:bg-ink-700">
              <ChevronDown className={cn('h-4 w-4 transition', !open && '-rotate-90')} />
            </button>
          </div>
        } />
      {open && (
        <div className="space-y-5 px-5 pt-5">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
            <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search services..." className="field pl-10" />
          </label>
          <div className="flex flex-wrap gap-2">
            {[[null, templates.length] as const, ...specialties].map(([name, count]) => (
              <button key={name ?? 'all'} onClick={() => setSpecialty(name)}
                className={cn('rounded-full px-3 py-1.5 text-xs font-medium transition',
                  specialty === name ? 'bg-crimson text-white' : 'bg-ink-750 text-gray-400 hover:text-gray-200')}>
                {name ?? 'All Specialties'} · {count}
              </button>
            ))}
          </div>
          {groups.map(group => {
            const keys = group.items.map(item => item.key);
            const available = keys.filter(key => !added.has(key));
            const allSelected = available.length > 0 && available.every(key => selected.has(key));
            return (
              <div key={group.name}>
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <ClipboardList className="h-4 w-4 text-crimson-bright" /> {group.name}
                    <span className="text-xs font-bold text-crimson-bright">{group.items.length}</span>
                  </div>
                  {available.length > 0 && (
                    <button onClick={() => toggleGroup(keys)}
                      className={cn('rounded-full px-2.5 py-1 text-xs', allSelected ? 'bg-crimson/15 text-crimson-bright' : 'text-gray-400 hover:text-white')}>
                      {allSelected ? 'Deselect all' : 'Select all'}
                    </button>
                  )}
                </div>
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {group.items.map(template => {
                    const isAdded = added.has(template.key);
                    const isSelected = selected.has(template.key);
                    return (
                      <button key={template.key} type="button" onClick={() => toggle(template.key)} disabled={isAdded}
                        className={cn('relative flex flex-col rounded-xl border p-4 text-left transition',
                          isSelected ? 'border-crimson bg-crimson/10' : 'border-ink-700 bg-ink-850 hover:border-ink-500',
                          isAdded && 'cursor-default opacity-90')}>
                        <span className="absolute right-3 top-3">
                          {isSelected ? <CheckCircle2 className="h-5 w-5 fill-crimson text-ink-900" />
                            : isAdded ? <CheckCircle2 className="h-5 w-5 text-crimson-bright" />
                            : <span className="block h-5 w-5 rounded-full border border-ink-600" />}
                        </span>
                        <span className="pr-7 text-sm font-semibold text-white">{template.name}</span>
                        <span className="mt-1 line-clamp-2 text-xs text-muted">{template.description}</span>
                        <span className="mt-3 flex items-center justify-between">
                          <span className="text-xs font-semibold text-crimson-bright">{formatServicePrice(template.priceType, template.price, null, currency)}</span>
                          <span className="rounded-full bg-crimson/10 px-2 py-0.5 text-[10px] text-crimson-bright/80">{template.duration} min</span>
                        </span>
                        {isAdded && <span className="mt-2 flex items-center gap-1 text-[11px] text-crimson-bright"><Check className="h-3 w-3" /> Added to your catalog</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
          {!groups.length && <p className="text-sm text-muted">No services match your search.</p>}
        </div>
      )}
    </Card>
  );
}
