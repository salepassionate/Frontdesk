import { AgentStudio } from '@/components/dashboard/agents/AgentStudio';

export default async function AgentStudioPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AgentStudio agentId={id} />;
}
