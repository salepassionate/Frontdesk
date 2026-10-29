-- Lets a business bring its own AI provider (Gemini or an OpenAI-compatible endpoint), not just
-- its own Gemini key — and gives the platform admin the same choice for the shared default.
-- For databases created before 2026-10-29. Run once:
--   docker compose exec -T db psql -U frontdesk -d frontdesk < db/migrations/2026-10-29-llm-provider.sql
begin;

-- 'gemini' (Google AI Studio) or 'openai' (OpenAI itself, or any OpenAI-compatible endpoint —
-- Groq, DeepSeek, Together, a local Ollama — via ai_base_url). Only takes effect once the
-- business also has its own ai_api_key; see src/lib/ai-settings.ts.
alter table businesses add column if not exists ai_provider text not null default 'gemini' check (ai_provider in ('gemini', 'openai'));
alter table businesses add column if not exists ai_base_url text not null default '';

insert into system_settings (key, value) values
	('llm.provider', '"gemini"'),
	('llm.base_url', '""')
on conflict (key) do nothing;

commit;
