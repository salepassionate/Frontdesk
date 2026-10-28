'use client';

import { useState, useEffect, type FormEvent } from 'react';
import { Video, Key, Sparkles, Volume2, ShieldCheck, ExternalLink, Save } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Field, Input, Select } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import { Toggle } from '@/components/ui/Toggle';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';

type IntegrationsData = {
  higgsfield_api_key: string;
  custom_gemini_key: string;
  image_style: string;
  default_voice_persona: string;
  continuous_voice: boolean;
};

export function IntegrationsTab() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState<IntegrationsData>({
    higgsfield_api_key: '',
    custom_gemini_key: '',
    image_style: 'studio_commercial',
    default_voice_persona: 'jarvis',
    continuous_voice: true,
  });

  useEffect(() => {
    api<IntegrationsData>('/api/settings/integrations')
      .then((data) => {
        setForm({
          higgsfield_api_key: data.higgsfield_api_key || '',
          custom_gemini_key: data.custom_gemini_key || '',
          image_style: data.image_style || 'studio_commercial',
          default_voice_persona: data.default_voice_persona || 'jarvis',
          continuous_voice: data.continuous_voice !== false,
        });
      })
      .catch((err) => {
        console.warn('Failed to load integrations, using defaults:', err);
      })
      .finally(() => setLoading(false));
  }, []);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/api/settings/integrations', {
        method: 'PUT',
        body: form,
      });
      if (typeof window !== 'undefined') {
        localStorage.setItem('jarvis_persona', form.default_voice_persona);
      }
      toast.success('AI & Integrations settings saved successfully');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-6">
      {/* 1. Higgsfield AI Video Generation */}
      <Card className="pb-5">
        <CardHeader
          icon={Video}
          title="Higgsfield AI Video Generation"
          subtitle="Generate cinematic 4K promotional product and service videos"
        />
        <div className="px-5 pt-4 space-y-4">
          <p className="text-xs text-gray-400">
            Provide your Higgsfield API key so Jarvis and your AI agents can render cinematic video previews of your
            catalog offerings, showcase new arrivals, and broadcast to Telegram and storefronts.
          </p>
          <Field label="Higgsfield API Key">
            <Input
              type="password"
              value={form.higgsfield_api_key}
              onChange={(e) => setForm({ ...form, higgsfield_api_key: e.target.value })}
              placeholder="hf_live_..."
            />
          </Field>
          <div className="flex items-center gap-2 text-xs text-cyan-400">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Jarvis will generate cinematic camera prompts tailored for Higgsfield</span>
          </div>
        </div>
      </Card>

      {/* 2. Custom Google Gemini Key Override */}
      <Card className="pb-5">
        <CardHeader
          icon={Key}
          title="Google AI Studio & LLM Credentials"
          subtitle="Optional custom Gemini key to override default platform quotas"
        />
        <div className="px-5 pt-4 space-y-4">
          <Field label="Google Gemini API Key (Optional)">
            <Input
              type="password"
              value={form.custom_gemini_key}
              onChange={(e) => setForm({ ...form, custom_gemini_key: e.target.value })}
              placeholder="AIzaSy..."
            />
          </Field>
          <div className="flex items-center justify-between text-xs text-gray-400">
            <span>Free Google AI Studio keys provide unlimited high-speed inference.</span>
            <a
              href="https://aistudio.google.com/app/apikey"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-cyan-400 hover:underline"
            >
              Get Free Key <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </Card>

      {/* 3. Jarvis Voice & Studio Imagery Preferences */}
      <Card className="pb-5">
        <CardHeader
          icon={Volume2}
          title="Jarvis Executive Voice & Creative Settings"
          subtitle="Cadence, synthesis accents, and photographic aesthetics"
        />
        <div className="grid gap-5 px-5 pt-4 md:grid-cols-2">
          <Field label="Default Voice Persona">
            <Select
              value={form.default_voice_persona}
              onChange={(e) => setForm({ ...form, default_voice_persona: e.target.value })}
            >
              <option value="jarvis">🇬🇧 Jarvis (British Executive)</option>
              <option value="friday">🇺🇸 Friday (Warm Female AI)</option>
              <option value="executive">👔 Executive (Consultative Neutral)</option>
            </Select>
          </Field>

          <Field label="AI Studio Image Aesthetic">
            <Select
              value={form.image_style}
              onChange={(e) => setForm({ ...form, image_style: e.target.value })}
            >
              <option value="studio_commercial">Commercial 8K Studio Lighting</option>
              <option value="cinematic_luxury">Cinematic Luxury & Moody Reflections</option>
              <option value="clean_minimalist">Clean Minimalist White Stage</option>
            </Select>
          </Field>

          <div className="flex items-center justify-between rounded-xl border border-ink-750 bg-ink-850/60 p-4 md:col-span-2">
            <div>
              <div className="text-xs font-semibold text-white">Hands-Free Continuous Voice Conversation</div>
              <div className="text-[11px] text-gray-400">
                Jarvis automatically resumes listening after finishing spoken replies so you never need to click.
              </div>
            </div>
            <Toggle
              checked={form.continuous_voice}
              onChange={(checked) => setForm({ ...form, continuous_voice: checked })}
            />
          </div>
        </div>
      </Card>

      {/* Submit */}
      <div className="flex justify-end">
        <Button type="submit" variant="primary" loading={busy} className="px-6">
          <Save className="h-4 w-4 mr-2" /> Save AI & Integrations
        </Button>
      </div>
    </form>
  );
}
