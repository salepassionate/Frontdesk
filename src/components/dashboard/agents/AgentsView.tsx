'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Bot, CheckCircle2, Lock, Mic, Pencil, Play, Plus, Power, Sparkles, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { EmptyState, PageSkeleton } from '@/components/ui/Feedback';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { useDashboard } from '@/components/dashboard/DashboardContext';
import { UpgradeModal } from '@/components/dashboard/UpgradeModal';
import type { Service } from '@/components/dashboard/services/ServiceModal';
import { ApiError, api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { errorMessage } from '@/lib/errors';
import { PLANS, VOICE_LABELS, type IndustryId, type PlanId } from '@/constants';
import { agentTemplatesFor, type AgentTemplate } from '@/constants/presets';
import { AgentEditModal } from './AgentEditModal';
import type { Agent, AgentSettings } from './types';

// AI Agents page (docs/APP_SPEC.md C13).

const COLOR: Record<AgentTemplate['color'], string> = {
  orange: 'bg-orange-500/15 text-orange-400', gray: 'bg-gray-500/15 text-gray-300', teal: 'bg-teal-500/15 text-teal-400',
  purple: 'bg-purple-500/15 text-purple-400', blue: 'bg-blue-500/15 text-blue-400', green: 'bg-green-500/15 text-green-400',
  amber: 'bg-amber-500/15 text-amber-400', red: 'bg-crimson/15 text-crimson-bright', indigo: 'bg-indigo-500/15 text-indigo-400',
};
const BUTTON: Record<AgentTemplate['color'], string> = {
  orange: 'bg-orange-600 hover:bg-orange-500', gray: 'bg-gray-600 hover:bg-gray-500', teal: 'bg-teal-600 hover:bg-teal-500',
  purple: 'bg-purple-600 hover:bg-purple-500', blue: 'bg-blue-600 hover:bg-blue-500', green: 'bg-green-600 hover:bg-green-500',
  amber: 'bg-amber-600 hover:bg-amber-500', red: 'bg-crimson hover:bg-crimson-bright', indigo: 'bg-indigo-600 hover:bg-indigo-500',
};
const cap = (text: string) => text[0].toUpperCase() + text.slice(1);

export function AgentsView() {
  const toast = useToast();
  const { business } = useDashboard();
  const [agents, setAgents] = useState<Agent[] | null>(null);
  const [plan, setPlan] = useState<PlanId>('free');
  const [services, setServices] = useState<Service[]>([]);
  const [editing, setEditing] = useState<Agent | 'new' | null>(null);
  const [upgrade, setUpgrade] = useState<string | null>(null);
  const [preview, setPreview] = useState<AgentTemplate | null>(null);
  const [filter, setFilter] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const templates = useMemo(() => agentTemplatesFor((business?.industry_id ?? 'other') as IndustryId), [business?.industry_id]);
  const max = PLANS[plan].agents;

  const load = useCallback(async () => {
    try {
      const [agentData, serviceData] = await Promise.all([
        api<{ agents: Agent[]; plan: PlanId }>('/api/agents'),
        api<{ services: Service[] }>('/api/services'),
      ]);
      setAgents(agentData.agents); setPlan(agentData.plan); setServices(serviceData.services);
    } catch (issue) { toast.error(errorMessage(issue)); }
  }, [toast]);
  useEffect(() => { void load(); }, [load]);

  if (!agents) return <PageSkeleton />;
  const atLimit = agents.length >= max;
  const limitText = `Agent limit reached (${agents.length}/${max}) on ${PLANS[plan].name} plan`;

  function newAgent() {
    if (atLimit) setUpgrade(`You've reached the ${PLANS[plan].name} plan limit of ${max} agent${max === 1 ? '' : 's'}. Upgrade to create more.`);
    else setEditing('new');
  }

  async function activate(template: AgentTemplate) {
    if (atLimit) { newAgent(); return; }
    setBusy(template.key);
    try {
      const { agent } = await api<{ agent: { name: string } }>('/api/agents/templates', { method: 'POST', body: { key: template.key } });
      toast.success(`"${agent.name}" activated — assign services in Edit`);
      await load();
    } catch (issue) {
      if (issue instanceof ApiError && issue.status === 402) setUpgrade(issue.message);
      else toast.error(errorMessage(issue));
    } finally { setBusy(null); }
  }

  async function save(settings: AgentSettings, serviceIds: string[]) {
    try {
      if (editing === 'new') await api('/api/agents', { method: 'POST', body: { ...settings, serviceIds } });
      else if (editing) await api(`/api/agents/${editing.id}`, { method: 'PUT', body: { ...settings, serviceIds } });
      toast.success(editing === 'new' ? 'Agent created' : 'Agent updated');
      setEditing(null);
      await load();
    } catch (issue) {
      if (issue instanceof ApiError && issue.status === 402) { setEditing(null); setUpgrade(issue.message); }
      else toast.error(errorMessage(issue));
    }
  }

  async function toggle(agent: Agent) {
    try {
      await api(`/api/agents/${agent.id}`, { method: 'PATCH', body: { is_active: !agent.is_active } });
      toast.success(agent.is_active ? 'Agent paused' : 'Agent activated');
      await load();
    } catch (issue) { toast.error(errorMessage(issue)); }
  }

  async function remove(agent: Agent) {
    if (!confirm(`Delete "${agent.name}"? This cannot be undone.`)) return;
    try { await api(`/api/agents/${agent.id}`, { method: 'DELETE' }); toast.success('Agent deleted'); await load(); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }

  const specialties = [...new Set(templates.map(template => template.tag))];
  const visibleTemplates = templates.filter(template => !filter || template.tag === filter);
  const activeKeys = new Set(agents.map(agent => agent.template_key).filter(Boolean));

  return (
    <div className="space-y-5">
      {atLimit && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-amber-500/30 bg-amber-500/10 px-5 py-3">
          <span className="flex items-center gap-2 text-sm font-medium text-amber-200"><Lock className="h-4 w-4 text-amber-400" /> {limitText}</span>
          <Button size="sm" variant="secondary" onClick={() => setUpgrade(limitText)}>Upgrade Plan</Button>
        </div>
      )}

      <Card className="pb-2">
        <CardHeader icon={Bot} title={`Active AI Agents (${agents.length}/${max === Infinity ? '∞' : max})`} subtitle="Your deployed voice agents handling client calls"
          action={<Button size="sm" onClick={newAgent}><Plus className="h-4 w-4" /> New Agent</Button>} />
        {agents.length === 0 ? (
          <EmptyState icon={Bot} title="No agents yet" description="Pick a pre-built agent below or create a custom one"
            action={<div className="flex flex-col items-center gap-2"><Button size="sm" onClick={newAgent}><Plus className="h-4 w-4" /> New Agent</Button><span className="text-xs text-muted">or choose a template ↓</span></div>} />
        ) : (
          <ul className="mt-4 divide-y divide-ink-700">
            {agents.map(agent => (
              <li key={agent.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-crimson/15 text-crimson-bright"><Mic className="h-5 w-5" /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-white">{agent.name}</span>
                    <span className={cn('text-xs font-medium', agent.is_active ? 'text-green-400' : 'text-muted')}>{agent.is_active ? 'Active' : 'Paused'}</span>
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted">
                    <span>Voice: {agent.voice} · {agent.personality} · {agent.interruption_sensitivity} interruption</span>
                    {agent.service_ids.length
                      ? <span className="rounded-full bg-crimson/15 px-2 py-0.5 text-[10px] font-semibold text-crimson-bright">{agent.service_ids.length} services</span>
                      : <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-400">No services assigned</span>}
                  </div>
                </div>
                <Link href={`/dashboard/agents/${agent.id}`} className="inline-flex items-center gap-1.5 rounded-field border border-ink-600 px-3 py-1.5 text-xs text-gray-200 hover:border-ink-500">
                  <Play className="h-3.5 w-3.5" /> Test
                </Link>
                <button onClick={() => void toggle(agent)} aria-label={agent.is_active ? 'Pause agent' : 'Activate agent'} title={agent.is_active ? 'Pause' : 'Activate'}
                  className={cn('rounded-lg p-2 hover:bg-ink-700', agent.is_active ? 'text-green-400' : 'text-gray-500')}><Power className="h-4 w-4" /></button>
                <button onClick={() => setEditing(agent)} aria-label="Edit agent" className="rounded-lg p-2 text-gray-500 hover:bg-ink-700 hover:text-white"><Pencil className="h-4 w-4" /></button>
                <button onClick={() => void remove(agent)} aria-label="Delete agent" className="rounded-lg p-2 text-crimson/80 hover:bg-crimson/10 hover:text-crimson-bright"><Trash2 className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="pb-5">
        <CardHeader icon={Sparkles} title="AI Agent Templates" subtitle="Choose a specialist and activate in one click"
          action={<span className="rounded-full bg-crimson/10 px-2.5 py-1 text-xs font-medium text-crimson-bright">{templates.length} agents available</span>} />
        <div className="flex flex-wrap gap-2 px-5 pt-4">
          {[null, ...specialties].map(tag => (
            <button key={tag ?? 'all'} onClick={() => setFilter(tag)}
              className={cn('rounded-full px-3 py-1.5 text-xs font-medium transition', filter === tag ? 'bg-crimson text-white' : 'bg-ink-750 text-gray-400 hover:text-gray-200')}>
              {tag ?? 'All'} · {tag ? templates.filter(template => template.tag === tag).length : templates.length}
            </button>
          ))}
        </div>
        <div className="grid gap-4 px-5 pt-5 md:grid-cols-2 xl:grid-cols-3">
          {visibleTemplates.map(template => {
            const active = activeKeys.has(template.key);
            return (
              <div key={template.key} className="flex flex-col rounded-xl border border-ink-700 bg-ink-850 p-5">
                <div className="flex items-start justify-between">
                  <span className={cn('flex h-10 w-10 items-center justify-center rounded-xl', COLOR[template.color])}><Bot className="h-5 w-5" /></span>
                  <span className={cn('rounded-full px-2.5 py-0.5 text-[10px] font-semibold', COLOR[template.color])}>{template.tag}</span>
                </div>
                <div className="mt-4 text-sm font-semibold text-white">{template.shortName} <span className="font-normal text-muted">— {template.title}</span></div>
                <div className="text-xs text-muted">{template.specialty}</div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {template.capabilities.slice(0, 3).map(capability => <span key={capability} className="rounded-full bg-ink-700 px-2 py-0.5 text-[10px] text-gray-300">{capability}</span>)}
                  {template.capabilities.length > 3 && <span className="rounded-full bg-ink-700 px-2 py-0.5 text-[10px] text-gray-500">+{template.capabilities.length - 3} more</span>}
                </div>
                <div className="mt-3 text-xs text-muted">Best for: {template.bestFor.join(', ')}</div>
                <div className="mt-1 text-xs text-gray-400">🎙 {cap(template.voice)} · {cap(template.personality)}</div>
                <div className="mt-4 flex gap-2 pt-1">
                  {active ? (
                    <span className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-field border border-ink-600 py-2 text-xs text-gray-400"><CheckCircle2 className="h-3.5 w-3.5" /> Already Active</span>
                  ) : (
                    <button onClick={() => void activate(template)} disabled={busy === template.key}
                      className={cn('inline-flex flex-1 items-center justify-center gap-1.5 rounded-field py-2 text-xs font-semibold text-white transition disabled:opacity-60', BUTTON[template.color])}>
                      <Plus className="h-3.5 w-3.5" /> Activate Agent
                    </button>
                  )}
                  <Button size="sm" variant="secondary" onClick={() => setPreview(template)}>Preview</Button>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {editing && <AgentEditModal agent={editing} services={services} currency={business?.currency ?? 'USD'} onClose={() => setEditing(null)} onSave={save} />}
      {upgrade !== null && <UpgradeModal currentPlan={plan} alert={upgrade || undefined} onClose={() => setUpgrade(null)} onUpgraded={() => void load()} />}
      {preview && (
        <Modal open onClose={() => setPreview(null)} title={preview.name} subtitle={`${preview.title} · ${preview.specialty}`} size="lg">
          <div className="space-y-4 text-sm">
            <div><div className="label-caps mb-1">VOICE</div><div className="text-gray-300">{VOICE_LABELS[preview.voice]} · {cap(preview.personality)} · {preview.interruption} interruption</div></div>
            <div><div className="label-caps mb-1">CAPABILITIES</div><div className="flex flex-wrap gap-1.5">{preview.capabilities.map(item => <span key={item} className="rounded-full bg-ink-700 px-2 py-0.5 text-xs text-gray-300">{item}</span>)}</div></div>
            <div><div className="label-caps mb-1">GREETING</div><p className="text-gray-300">{preview.greeting.replaceAll('{business}', business?.name ?? 'your business')}</p></div>
            <div><div className="label-caps mb-1">SYSTEM PROMPT</div><p className="whitespace-pre-wrap font-mono text-xs text-gray-400">{preview.systemPrompt.replaceAll('{business}', business?.name ?? 'your business')}</p></div>
          </div>
        </Modal>
      )}
    </div>
  );
}
