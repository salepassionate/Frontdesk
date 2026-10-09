'use client';

import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Info, Search } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { cn, formatServicePrice } from '@/lib/utils';
import type { Service } from '@/components/dashboard/services/ServiceModal';
import { AgentSettingsFields } from './AgentSettingsFields';
import { EMPTY_AGENT, type Agent, type AgentSettings } from './types';

/** Two-step Edit Agent / New Agent modal (docs/APP_SPEC.md C13). */
export function AgentEditModal({ agent, services, currency, onClose, onSave }: {
  agent: Agent | 'new'; services: Service[]; currency: string; onClose: () => void;
  onSave: (settings: AgentSettings, serviceIds: string[]) => Promise<void>;
}) {
  const isNew = agent === 'new';
  const [step, setStep] = useState<1 | 2>(1);
  const [settings, setSettings] = useState<AgentSettings>(isNew ? EMPTY_AGENT : agent);
  const [selected, setSelected] = useState<Set<string>>(new Set(isNew ? [] : agent.service_ids));
  const [filter, setFilter] = useState('');
  const [busy, setBusy] = useState(false);
  const visible = useMemo(() => services.filter(service => service.name.toLowerCase().includes(filter.trim().toLowerCase())), [services, filter]);

  async function save() {
    setBusy(true);
    try { await onSave(settings, [...selected]); } finally { setBusy(false); }
  }

  const steps = (
    <span className="flex items-center gap-1.5">
      {[1, 2].map(dot => <span key={dot} className={cn('h-1.5 rounded-full transition-all', dot === step ? 'w-5 bg-crimson' : 'w-1.5 bg-ink-500')} />)}
    </span>
  );

  return (
    <Modal open onClose={onClose} size="lg" title={isNew ? 'New Agent' : 'Edit Agent'}
      subtitle={<span className="flex items-center gap-3">{steps}{step === 1 ? 'Step 1 of 2 — Agent Settings' : 'Step 2 of 2 — Assign Services'}</span>}
      footer={step === 1 ? <>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button onClick={() => setStep(2)} disabled={!settings.name.trim()}>Next: Assign Services <ArrowRight className="h-4 w-4" /></Button>
      </> : <>
        <span className="mr-auto self-center text-xs font-semibold text-crimson-bright">{selected.size} services assigned</span>
        <Button variant="ghost" onClick={() => setStep(1)} disabled={busy}><ArrowLeft className="h-4 w-4" /> Back</Button>
        <Button onClick={() => void save()} loading={busy}>{isNew ? 'Create Agent' : 'Save Changes'}</Button>
      </>}>
      {step === 1 ? <AgentSettingsFields value={settings} onChange={setSettings} /> : (
        <div className="space-y-4">
          <div className="flex gap-3 rounded-xl border border-blue-500/30 bg-blue-500/10 p-4">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />
            <div>
              <div className="text-sm font-semibold text-white">Which services can this agent discuss?</div>
              <div className="mt-1 text-xs text-gray-400">The AI will only recommend and answer questions about the services you select here. Different agents can have different service scopes.</div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <label className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
              <input value={filter} onChange={event => setFilter(event.target.value)} placeholder="Filter services..." className="field pl-10" />
            </label>
            <button onClick={() => setSelected(new Set())} className="text-xs text-gray-400 hover:text-white">Clear all</button>
          </div>
          <div className="flex justify-between text-xs text-muted"><span>{services.length} services available</span><span>{selected.size} selected</span></div>
          <ul className="max-h-80 space-y-2 overflow-y-auto pr-1">
            {visible.map(service => {
              const on = selected.has(service.id);
              return (
                <li key={service.id}>
                  <button type="button" onClick={() => setSelected(current => {
                    const next = new Set(current);
                    if (next.has(service.id)) next.delete(service.id); else next.add(service.id);
                    return next;
                  })}
                    className={cn('flex w-full items-center gap-3 rounded-xl border p-3 text-left transition',
                      on ? 'border-crimson bg-crimson/10' : 'border-ink-700 bg-ink-850 hover:border-ink-500')}>
                    {on ? <CheckCircle2 className="h-5 w-5 shrink-0 fill-crimson text-ink-900" /> : <span className="h-5 w-5 shrink-0 rounded-full border border-ink-500" />}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-white">{service.name}</span>
                      {service.description && <span className="block truncate text-xs text-muted">{service.description}</span>}
                    </span>
                    <span className="rounded-full bg-ink-700 px-2 py-0.5 text-[10px] text-gray-400">{service.duration_minutes} min</span>
                    <span className="w-28 text-right text-xs font-semibold text-crimson-bright">{formatServicePrice(service.price_type, service.price, service.price_max, currency)}</span>
                  </button>
                </li>
              );
            })}
            {!services.length && <li className="py-6 text-center text-sm text-muted">No services yet — add some on the Services page.</li>}
          </ul>
        </div>
      )}
    </Modal>
  );
}
