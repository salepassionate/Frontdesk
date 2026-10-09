export type Agent = {
  id: string; name: string; voice: string; personality: string; interruption_sensitivity: string; language: string;
  greeting: string; system_prompt: string; is_active: boolean; template_key: string; service_ids: string[];
};

export type AgentSettings = Pick<Agent, 'name' | 'voice' | 'personality' | 'interruption_sensitivity' | 'language' | 'greeting' | 'system_prompt'>;

export const EMPTY_AGENT: AgentSettings = {
  name: '', voice: 'marin', personality: 'professional', interruption_sensitivity: 'medium', language: 'en', greeting: '', system_prompt: '',
};
