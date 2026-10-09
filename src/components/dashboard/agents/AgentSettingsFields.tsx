'use client';

import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { INTERRUPTION_LABELS, INTERRUPTION_LEVELS, LANGUAGES, PERSONALITIES, VOICES, VOICE_LABELS } from '@/constants';
import type { AgentSettings } from './types';

/** Agent settings fields shared by the Edit Agent modal (step 1) and Agent Studio "Configure". */
export function AgentSettingsFields({ value, onChange }: { value: AgentSettings; onChange: (value: AgentSettings) => void }) {
  const set = (field: keyof AgentSettings) => (event: { target: { value: string } }) => onChange({ ...value, [field]: event.target.value });
  return (
    <div className="space-y-4">
      <Field label={<>Agent Name <span className="text-crimson-bright">*</span></>}>
        <Input value={value.name} onChange={set('name')} required maxLength={80} placeholder="e.g. Rex – Sales Coordinator" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Voice">
          <Select value={value.voice} onChange={set('voice')}>
            {VOICES.map(voice => <option key={voice} value={voice}>{VOICE_LABELS[voice]}</option>)}
          </Select>
        </Field>
        <Field label="Personality">
          <Select value={value.personality} onChange={set('personality')}>
            {PERSONALITIES.map(personality => <option key={personality} value={personality}>{personality[0].toUpperCase() + personality.slice(1)}</option>)}
          </Select>
        </Field>
      </div>
      <Field label="Interruption Sensitivity">
        <Select value={value.interruption_sensitivity} onChange={set('interruption_sensitivity')}>
          {INTERRUPTION_LEVELS.map(level => <option key={level} value={level}>{INTERRUPTION_LABELS[level]}</option>)}
        </Select>
      </Field>
      <Field label="Language">
        <Select value={value.language} onChange={set('language')}>
          {LANGUAGES.map(language => <option key={language.code} value={language.code}>{language.name}</option>)}
        </Select>
      </Field>
      <Field label="Greeting Message" hint="First thing the AI says when the call connects">
        <Textarea rows={3} value={value.greeting} onChange={set('greeting')} maxLength={1000} />
      </Field>
      <Field label="System Prompt" hint="Instructions for how the AI should behave on client calls">
        <Textarea rows={7} value={value.system_prompt} onChange={set('system_prompt')} maxLength={8000} className="font-mono text-xs" />
      </Field>
    </div>
  );
}
