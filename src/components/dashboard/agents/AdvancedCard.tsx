'use client';

import { useEffect, useState } from 'react';
import { Check, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Field, Input } from '@/components/ui/Field';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import type { AiSettings } from './ModelKeyCard';

// AI Agents › Configure › Advanced: how the Telegram bot is tuned. An empty box uses the
// platform's value (shown as the placeholder); "Reset" empties it.

const HINTS: Record<string, string> = {
  history_turns: 'How many recent messages the AI reads before it answers.',
  max_results: 'How many products it shows when a buyer asks for suggestions.',
  max_quantity: 'The most of one item a buyer can put in an order.',
  max_album: 'How many photos it sends in one answer.',
  memory_after: 'How long a chat sits quiet before the AI writes down what it learned.',
  assist_per_day: 'How many times a day your team can use the AI assistant in the dashboard.',
};

export function AdvancedCard() {
  const toast = useToast();
  const [settings, setSettings] = useState<AiSettings | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  function apply(loaded: AiSettings) {
    setSettings(loaded);
    setValues(Object.fromEntries(Object.keys(loaded.bounds).map(key => [key, loaded.bot_settings[key] === undefined ? '' : String(loaded.bot_settings[key])])));
  }
  useEffect(() => {
    api<AiSettings>('/api/settings/ai').then(apply).catch(issue => toast.error(errorMessage(issue)));
  }, [toast]);

  if (!settings) return null;

  async function save() {
    setSaving(true);
    try {
      apply(await api<AiSettings>('/api/settings/ai', { method: 'PATCH', body: { bot_settings: values } }));
      toast.success('Advanced settings saved');
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setSaving(false); }
  }

  return (
    <Card className="pb-5">
      <CardHeader icon={SlidersHorizontal} title="Advanced" subtitle="Fine-tune your Telegram bot. Leave a box empty to use the platform's value." />
      <div className="grid gap-4 px-5 pt-5 sm:grid-cols-2">
        {Object.entries(settings.bounds).map(([key, { min, max, label }]) => (
          <Field key={key} label={`${label} (${min}–${max})`} hint={HINTS[key]}>
            <div className="flex gap-2">
              <Input type="number" inputMode="numeric" min={min} max={max} step={1} value={values[key] ?? ''} placeholder={String(settings.defaults[key])}
                onChange={event => setValues({ ...values, [key]: event.target.value })} />
              <Button type="button" variant="ghost" size="sm" className="h-10" disabled={!values[key]} onClick={() => setValues({ ...values, [key]: '' })}>Reset</Button>
            </div>
          </Field>
        ))}
      </div>
      <div className="px-5 pt-5"><Button onClick={() => void save()} loading={saving}>{!saving && <Check className="h-4 w-4" />} Save advanced settings</Button></div>
    </Card>
  );
}
