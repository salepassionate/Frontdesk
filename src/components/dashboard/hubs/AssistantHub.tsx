'use client';

import { AgentsView } from '@/components/dashboard/agents/AgentsView';
import { SkillsView } from '@/components/dashboard/skills/SkillsView';
import { KnowledgeView } from '@/components/dashboard/knowledge/KnowledgeView';
import { TabbedHub } from './TabbedHub';

export function AssistantHub() {
  return <TabbedHub tabs={[
    { id: 'agents', label: 'AI Agents', content: <AgentsView /> },
    { id: 'skills', label: 'Skills', content: <SkillsView /> },
    { id: 'knowledge', label: 'Knowledge', content: <KnowledgeView /> },
  ]} />;
}
