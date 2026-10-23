export type Agent = {
  id: string; name: string; voice: string; personality: string; interruption_sensitivity: string; language: string;
  greeting: string; system_prompt: string; agent_role: string; sales_style: string; sales_goal: string;
  is_active: boolean; template_key: string; service_ids: string[];
  llm_model: string; llm_fallbacks: string[]; temperature: number | null;
};

export type AgentSettings = Pick<Agent, 'name' | 'voice' | 'personality' | 'interruption_sensitivity' | 'language' | 'greeting' | 'system_prompt'
  | 'agent_role' | 'sales_style' | 'sales_goal'>;

export const EMPTY_AGENT: AgentSettings = {
  name: '', voice: 'marin', personality: 'professional', interruption_sensitivity: 'medium', language: 'en', greeting: '', system_prompt: '',
  agent_role: 'sales', sales_style: 'consultative', sales_goal: 'visit',
};
