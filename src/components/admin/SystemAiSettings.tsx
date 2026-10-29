'use client';

import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';

// Admin › System: the platform's AI models and the bot's default tuning.

type Platform = {
  provider: string; base_url: string;
  default_model: string; fallback_models: string[]; models: string[];
  bot_defaults: Record<string, number>; bounds: Record<string, { min: number; max: number; label: string }>;
};

const lines = (text: string) => text.split(/[\n,]/).map(entry => entry.trim()).filter(Boolean);
const PROVIDERS = [
  { value: 'gemini', label: 'Google Gemini' },
  { value: 'openai', label: 'OpenAI (or an OpenAI-compatible endpoint)' },
];

export function SystemAiSettings() {
  const toast = useToast();
  const [data, setData] = useState<Platform | null>(null);
  const [provider, setProvider] = useState('gemini');
  const [baseUrl, setBaseUrl] = useState('');
  const [model, setModel] = useState('');
  const [fallbacks, setFallbacks] = useState('');
  const [models, setModels] = useState('');
  const [defaults, setDefaults] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  function apply(loaded: Platform) {
    setData(loaded); setProvider(loaded.provider); setBaseUrl(loaded.base_url);
    setModel(loaded.default_model); setFallbacks(loaded.fallback_models.join('\n')); setModels(loaded.models.join('\n'));
    setDefaults(Object.fromEntries(Object.entries(loaded.bot_defaults).map(([key, value]) => [key, String(value)])));
  }
  useEffect(() => { api<Platform>('/api/admin/ai-settings').then(apply).catch(issue => toast.error(errorMessage(issue))); }, [toast]);

  if (!data) return null;

  async function save() {
    setSaving(true);
    try {
      apply(await api<Platform>('/api/admin/ai-settings', {
        method: 'PATCH',
        body: { provider, base_url: baseUrl.trim(), default_model: model, fallback_models: lines(fallbacks), models: lines(models), bot_defaults: defaults },
      }));
      toast.success('AI settings saved');
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setSaving(false); }
  }

  return (
    <Card className="p-5">
      <div className="mb-1 font-semibold text-white">AI models &amp; bot defaults</div>
      <p className="mb-4 text-sm text-muted">The platform&apos;s values. A shop can pick its own provider, key and model (AI Agents › Model &amp; key) and its own bot values (Advanced); whatever it leaves empty uses these.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Default provider" hint="Used for every shop that hasn't set its own.">
          <Select value={provider} onChange={event => setProvider(event.target.value)}>
            {PROVIDERS.map(entry => <option key={entry.value} value={entry.value}>{entry.label}</option>)}
          </Select>
        </Field>
        {provider === 'openai' && (
          <Field label="Endpoint (optional)" hint="Leave empty for OpenAI itself, or point this at Groq, DeepSeek, Together, a local Ollama, etc.">
            <Input value={baseUrl} onChange={event => setBaseUrl(event.target.value)} placeholder="https://api.openai.com/v1" maxLength={200} />
          </Field>
        )}
        <Field label="Default model" hint="Used when an agent has none chosen."><Input value={model} onChange={event => setModel(event.target.value)} maxLength={80} /></Field>
        <Field label="Fallback models" hint="One per line, in order. Tried when the model is busy (429 / 503)."><Textarea rows={3} value={fallbacks} onChange={event => setFallbacks(event.target.value)} /></Field>
        <Field label="Models offered to shops" hint="One per line. Shops can still type another name." className="sm:col-span-2"><Textarea rows={4} value={models} onChange={event => setModels(event.target.value)} /></Field>
      </div>
      <div className="mt-4 mb-2 text-sm font-medium text-white">Bot defaults</div>
      <div className="grid gap-4 sm:grid-cols-3">
        {Object.entries(data.bounds).map(([key, { min, max, label }]) => (
          <Field key={key} label={`${label} (${min}–${max})`}>
            <Input type="number" inputMode="numeric" min={min} max={max} step={1} value={defaults[key] ?? ''} onChange={event => setDefaults({ ...defaults, [key]: event.target.value })} />
          </Field>
        ))}
      </div>
      <div className="mt-5"><Button onClick={() => void save()} loading={saving}>{!saving && <Check className="h-4 w-4" />} Save AI settings</Button></div>
    </Card>
  );
}
