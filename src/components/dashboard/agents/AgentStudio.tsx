'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Bot, Calendar, Check, Mic, Play, Settings2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { PageSkeleton } from '@/components/ui/Feedback';
import { Tabs } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';
import { useDashboard } from '@/components/dashboard/DashboardContext';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { errorMessage } from '@/lib/errors';
import { AdvancedCard } from './AdvancedCard';
import { AgentSettingsFields } from './AgentSettingsFields';
import { ModelKeyCard } from './ModelKeyCard';
import { StudioBooking } from './StudioBooking';
import { StudioVoiceCall } from './StudioVoiceCall';
import type { Agent, AgentSettings } from './types';

type WidgetData = { services: { id: string; name: string; duration_minutes: number }[]; closedDays: number[] };

/** Agent Studio (docs/APP_SPEC.md C14): configure an agent and test it live. */
export function AgentStudio({ agentId }: { agentId: string }) {
  const toast = useToast();
  const { business, terms } = useDashboard();
  const [agent, setAgent] = useState<Agent | null>(null);
  const [widget, setWidget] = useState<WidgetData | null>(null);
  const [tab, setTab] = useState<'configure' | 'test'>('test');
  const [testTab, setTestTab] = useState<'voice' | 'book'>('voice');
  const [draft, setDraft] = useState<AgentSettings | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const { agent: loaded } = await api<{ agent: Agent }>(`/api/agents/${agentId}`);
      setAgent(loaded); setDraft(loaded);
      if (business) setWidget(await api<WidgetData>(`/api/public/widget?businessId=${business.id}&agentId=${agentId}`).catch(() => ({ services: [], closedDays: [] })));
    } catch (issue) { toast.error(errorMessage(issue)); }
  }, [agentId, business, toast]);
  useEffect(() => { void load(); }, [load]);

  async function save() {
    if (!draft || !agent) return;
    setSaving(true);
    try {
      await api(`/api/agents/${agent.id}`, { method: 'PUT', body: draft });
      toast.success('Agent updated');
      await load();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setSaving(false); }
  }

  if (!agent || !draft || !business) return <PageSkeleton />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link href="/dashboard/agents" className="inline-flex items-center gap-1 rounded-field border border-ink-700 px-3 py-1.5 text-xs text-gray-300 hover:bg-ink-800"><ArrowLeft className="h-3.5 w-3.5" /> Back</Link>
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-crimson/15 text-crimson-bright"><Bot className="h-5 w-5" /></span>
          <div>
            <div className="flex items-center gap-2 text-base font-semibold text-white">{agent.name}
              <span className={cn('text-xs font-medium', agent.is_active ? 'text-green-400' : 'text-muted')}>{agent.is_active ? 'Active' : 'Paused'}</span>
            </div>
            <div className="text-xs text-muted">Voice: {agent.voice} · {agent.personality}</div>
          </div>
        </div>
        <Tabs value={tab} onChange={setTab} tabs={[
          { id: 'configure', label: <span className="flex items-center gap-1.5"><Settings2 className="h-4 w-4" /> Configure</span> },
          { id: 'test', label: <span className="flex items-center gap-1.5"><Play className="h-4 w-4" /> Test Live</span> },
        ]} />
      </div>

      {tab === 'configure' ? (
        <div className="space-y-5">
          <Card className="pb-5">
            <CardHeader icon={Settings2} title="Agent Configuration" subtitle="Update how this agent behaves on client calls" />
            <div className="px-5 pt-5"><AgentSettingsFields value={draft} onChange={setDraft} /></div>
            <div className="px-5 pt-5"><Button onClick={() => void save()} loading={saving}>{!saving && <Check className="h-4 w-4" />} Save Changes</Button></div>
          </Card>
          <ModelKeyCard key={agent.id} agent={agent} onSaved={() => void load()} />
          <AdvancedCard />
        </div>
      ) : (
        <>
          <Tabs value={testTab} onChange={setTestTab} tabs={[
            { id: 'voice', label: <span className="flex items-center gap-1.5"><Mic className="h-4 w-4" /> Voice Call</span> },
            { id: 'book', label: <span className="flex items-center gap-1.5"><Calendar className="h-4 w-4" /> Book {terms.appointment}</span> },
          ]} />
          {testTab === 'voice'
            ? <StudioVoiceCall businessId={business.id} agent={agent} term={terms.appointment} />
            : <StudioBooking businessId={business.id} agentId={agent.id} term={terms.appointment} services={widget?.services ?? []} closedDays={widget?.closedDays ?? []} />}
        </>
      )}
    </div>
  );
}
