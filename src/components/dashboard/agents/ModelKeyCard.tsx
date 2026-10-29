'use client';

import { useEffect, useState } from 'react';
import { Check, Cpu, KeyRound, X, Zap } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Field, Input, Select } from '@/components/ui/Field';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';
import type { Agent } from './types';

// AI Agents › Configure › Model & key (db/configurable.sql section 6): which Google AI
// model the agent uses, how creative it is, the shop's own key, and which agent
// answers on Telegram. The key is write-only: the server only returns its last 4 characters.

export type AiSettings = {
  has_key: boolean; key_hint: string; provider: string; base_url: string; chat_agent_id: string | null; models: string[];
  bot_settings: Record<string, number>; defaults: Record<string, number>;
  bounds: Record<string, { min: number; max: number; label: string }>;
};

const OTHER = '__other__';
const PROVIDERS = [
  { value: 'gemini', label: 'Google Gemini' },
  { value: 'openai', label: 'OpenAI (or an OpenAI-compatible endpoint)' },
];

export function ModelKeyCard({ agent, onSaved }: { agent: Agent; onSaved: () => void }) {
  const toast = useToast();
  const [settings, setSettings] = useState<AiSettings | null>(null);
  const [agents, setAgents] = useState<{ id: string; name: string; is_active: boolean }[]>([]);
  const [model, setModel] = useState(agent.llm_model);
  const [otherMode, setOtherMode] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const [fallbacks, setFallbacks] = useState<string[]>(agent.llm_fallbacks);
  const [extraFallback, setExtraFallback] = useState('');
  const [temperature, setTemperature] = useState<number | null>(agent.temperature);
  const [newKey, setNewKey] = useState('');
  const [removeKey, setRemoveKey] = useState(false);
  const [provider, setProvider] = useState('gemini');
  const [baseUrl, setBaseUrl] = useState('');
  const [chatAgent, setChatAgent] = useState('');
  const [busy, setBusy] = useState<'' | 'save' | 'test'>('');
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    Promise.all([api<AiSettings>('/api/settings/ai'), api<{ agents: { id: string; name: string; is_active: boolean }[] }>('/api/agents')])
      .then(([loaded, list]) => {
        setSettings(loaded); setOtherMode(Boolean(agent.llm_model) && !loaded.models.includes(agent.llm_model));
        setChatAgent(loaded.chat_agent_id ?? ''); setAgents(list.agents);
        setProvider(loaded.provider || 'gemini'); setBaseUrl(loaded.base_url || '');
      })
      .catch(issue => toast.error(errorMessage(issue)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast]);

  if (!settings) return null;
  const listed = settings.models;
  const selected = otherMode ? OTHER : model;
  const chosenModel = model;
  const showKey = settings.has_key && !replacing && !removeKey;

  function pick(value: string) {
    setOtherMode(value === OTHER);
    if (value !== OTHER) setModel(value);
  }
  function addFallback(name: string) {
    const clean = name.trim();
    if (clean && !fallbacks.includes(clean) && fallbacks.length < 5) setFallbacks([...fallbacks, clean]);
    setExtraFallback('');
  }

  async function test() {
    setBusy('test'); setResult(null);
    try {
      const answer = await api<{ ok: boolean; latency_ms?: number; model?: string; error?: string }>('/api/ai/test', {
        method: 'POST', body: { model: chosenModel.trim() || undefined, fallbacks, apiKey: newKey.trim() || undefined, provider, baseUrl: baseUrl.trim() || undefined },
      });
      setResult(answer.ok
        ? { ok: true, text: `Works — ${answer.model} answered in ${((answer.latency_ms ?? 0) / 1000).toFixed(1)} s.` }
        : { ok: false, text: answer.error ?? 'The test did not work.' });
    } catch (issue) { setResult({ ok: false, text: errorMessage(issue) }); }
    finally { setBusy(''); }
  }

  async function save() {
    setBusy('save');
    try {
      await api(`/api/agents/${agent.id}`, { method: 'PATCH', body: { llm_model: chosenModel.trim(), llm_fallbacks: fallbacks, temperature } });
      const keyChange = newKey.trim() ? { ai_api_key: newKey.trim() } : removeKey ? { ai_api_key: '' } : {};
      const saved = await api<AiSettings>('/api/settings/ai', {
        method: 'PATCH', body: { chat_agent_id: chatAgent || null, ai_provider: provider, ai_base_url: baseUrl.trim(), ...keyChange },
      });
      setSettings(saved); setNewKey(''); setRemoveKey(false); setReplacing(false);
      toast.success('Model & key saved');
      onSaved();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(''); }
  }

  const available = listed.filter(name => name !== chosenModel.trim() && !fallbacks.includes(name));
  const creativity = temperature === null ? 'Default' : temperature < 0.25 ? 'Precise' : temperature > 0.7 ? 'Creative' : 'Balanced';

  return (
    <Card className="pb-5">
      <CardHeader icon={Cpu} title="Model & key" subtitle="Which AI answers, how creative it is, and whose account pays for it" />
      <div className="space-y-4 px-5 pt-5">
        <Field label="Which agent answers on Telegram" hint="Your Telegram bot uses this agent's personality, model and creativity.">
          <Select value={chatAgent} onChange={event => setChatAgent(event.target.value)}>
            <option value="">The first active agent</option>
            {agents.map(entry => <option key={entry.id} value={entry.id}>{entry.name}{entry.is_active ? '' : ' (paused)'}</option>)}
          </Select>
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="AI model" hint="Left on default, the platform picks the model.">
            <Select value={selected} onChange={event => pick(event.target.value)}>
              <option value="">Platform default</option>
              {listed.map(name => <option key={name} value={name}>{name}</option>)}
              <option value={OTHER}>Other…</option>
            </Select>
          </Field>
          {selected === OTHER && (
            <Field label="Model name" hint="Exactly as the provider names it, e.g. gemini-3.5-flash or gpt-4o-mini">
              <Input value={model} onChange={event => setModel(event.target.value)} maxLength={80} placeholder="gemini-… or gpt-…" />
            </Field>
          )}
        </div>

        <div>
          <div className="mb-1.5 text-xs font-medium text-gray-300">Fallback models</div>
          <div className="flex flex-wrap items-center gap-2">
            {fallbacks.map(name => (
              <span key={name} className="inline-flex items-center gap-1 rounded-full border border-ink-600 bg-ink-750 px-2.5 py-1 text-xs text-gray-200">
                {name}
                <button type="button" aria-label={`Remove ${name}`} onClick={() => setFallbacks(fallbacks.filter(entry => entry !== name))} className="text-muted hover:text-white"><X className="h-3 w-3" /></button>
              </span>
            ))}
            {!fallbacks.length && <span className="text-xs text-muted">Platform fallbacks</span>}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <Select value="" onChange={event => addFallback(event.target.value)} className="max-w-[16rem]" disabled={!available.length || fallbacks.length >= 5}>
              <option value="">Add a fallback…</option>
              {available.map(name => <option key={name} value={name}>{name}</option>)}
            </Select>
            <Input value={extraFallback} onChange={event => setExtraFallback(event.target.value)} placeholder="or type a model name" maxLength={80} className="max-w-[16rem]"
              onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); addFallback(extraFallback); } }} />
            <Button type="button" variant="secondary" size="sm" className="h-10" onClick={() => addFallback(extraFallback)} disabled={!extraFallback.trim()}>Add</Button>
          </div>
          <p className="mt-1.5 text-xs text-muted">Used in this order when the main model is busy or over its limit.</p>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-gray-300">
            <span>Creativity: <span className="text-white">{creativity}{temperature !== null && ` (${temperature.toFixed(2)})`}</span></span>
            <label className="flex items-center gap-1.5 font-normal text-muted">
              <input type="checkbox" checked={temperature === null} onChange={event => setTemperature(event.target.checked ? null : 0.4)} /> Default
            </label>
          </div>
          <input type="range" min={0} max={1} step={0.05} value={temperature ?? 0.4} disabled={temperature === null} aria-label="Creativity"
            onChange={event => setTemperature(Number(event.target.value))} className={cn('w-full accent-brand', temperature === null && 'opacity-40')} />
          <div className="flex justify-between text-[11px] text-muted"><span>Precise</span><span>Creative</span></div>
        </div>

        <div className="rounded-field border border-ink-700 bg-ink-900/40 p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-medium text-gray-300"><KeyRound className="h-3.5 w-3.5" /> Your own AI provider &amp; key</div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Provider">
              <Select value={provider} onChange={event => setProvider(event.target.value)}>
                {PROVIDERS.map(entry => <option key={entry.value} value={entry.value}>{entry.label}</option>)}
              </Select>
            </Field>
            {provider === 'openai' && (
              <Field label="Endpoint (optional)" hint="Leave empty for OpenAI itself — or point this at Groq, DeepSeek, Together, a local Ollama, etc.">
                <Input value={baseUrl} onChange={event => setBaseUrl(event.target.value)} placeholder="https://api.openai.com/v1" maxLength={200} />
              </Field>
            )}
          </div>
          {showKey ? (
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span className="text-green-400">Using your own key ••••{settings.key_hint}</span>
              <Button type="button" variant="secondary" size="sm" onClick={() => setReplacing(true)}>Replace</Button>
              <Button type="button" variant="danger" size="sm" onClick={() => setRemoveKey(true)}>Remove</Button>
            </div>
          ) : removeKey ? (
            <div className="flex flex-wrap items-center gap-3 text-xs text-amber-300">
              The key will be removed when you save, and the platform key is used again.
              <Button type="button" variant="ghost" size="sm" onClick={() => setRemoveKey(false)}>Keep my key</Button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Input type="password" autoComplete="off" value={newKey} onChange={event => setNewKey(event.target.value)} className="max-w-md"
                placeholder={provider === 'openai' ? 'Paste your OpenAI-compatible API key (sk-…)' : 'Paste a key from Google AI Studio (AIza…)'} maxLength={200} />
              {replacing && <Button type="button" variant="ghost" size="sm" onClick={() => { setReplacing(false); setNewKey(''); }}>Cancel</Button>}
            </div>
          )}
          <p className="text-xs text-muted">Your AI usage is then billed to your own account, not the platform. {!settings.has_key && !newKey && 'Without a key, the platform default is used.'}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" onClick={() => void save()} loading={busy === 'save'}>{busy !== 'save' && <Check className="h-4 w-4" />} Save model & key</Button>
          <Button type="button" variant="secondary" onClick={() => void test()} loading={busy === 'test'}>{busy !== 'test' && <Zap className="h-4 w-4" />} Test</Button>
          {result && <span className={cn('text-xs', result.ok ? 'text-green-400' : 'text-brand-bright')}>{result.text}</span>}
        </div>
      </div>
    </Card>
  );
}
