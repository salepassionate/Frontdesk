'use client';

import { AiAssist } from '@/components/ui/AiAssist';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { AGENT_ROLES, INTERRUPTION_LABELS, INTERRUPTION_LEVELS, LANGUAGES, PERSONALITIES, SALES_GOALS, SALES_STYLES, VOICES, VOICE_LABELS } from '@/constants';
import type { AgentSettings } from './types';

/** Agent settings fields shared by the Edit Agent modal (step 1) and Agent Studio "Configure". */
export function AgentSettingsFields({ value, onChange }: { value: AgentSettings; onChange: (value: AgentSettings) => void }) {
  const set = (field: keyof AgentSettings) => (event: { target: { value: string } }) => onChange({ ...value, [field]: event.target.value });
  return (
    <div className="space-y-4">
      <Field label={<>Agent Name <span className="text-crimson-bright">*</span></>} hint="The AI introduces itself by the first part, e.g. “Hana” in “Hana – Sales Agent”">
        <Input value={value.name} onChange={set('name')} required maxLength={80} placeholder="e.g. Hana – Sales Agent" />
      </Field>
      <Field label="Role" hint={AGENT_ROLES.find(role => role.id === value.agent_role)?.hint}>
        <Select value={value.agent_role} onChange={set('agent_role')}>
          {AGENT_ROLES.map(role => <option key={role.id} value={role.id}>{role.label}</option>)}
        </Select>
      </Field>
      {value.agent_role === 'sales' && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Sales style" hint={SALES_STYLES.find(style => style.id === value.sales_style)?.hint}>
            <Select value={value.sales_style} onChange={set('sales_style')}>
              {SALES_STYLES.map(style => <option key={style.id} value={style.id}>{style.label}</option>)}
            </Select>
          </Field>
          <Field label="Main goal" hint="The next step it works toward in every conversation">
            <Select value={value.sales_goal} onChange={set('sales_goal')}>
              {SALES_GOALS.map(goal => <option key={goal.id} value={goal.id}>{goal.label}</option>)}
            </Select>
          </Field>
        </div>
      )}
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
      <AiAssist task="improve_text" label="Improve greeting" acceptLabel="Use this greeting" className="-mt-2"
        getInputs={() => (!value.greeting.trim() ? 'Write a greeting first, then the AI can improve it.' : {
          field: 'Agent greeting (first words on a call)', text: value.greeting, instruction: `Keep it short and welcoming, spoken aloud by a ${value.personality} assistant.`,
        })}
        onAccept={result => onChange({ ...value, greeting: result.text ?? value.greeting })} />
      <Field label="System Prompt" hint="Instructions for how the AI should behave on client calls">
        <Textarea rows={7} value={value.system_prompt} onChange={set('system_prompt')} maxLength={8000} className="font-mono text-xs" />
      </Field>
    </div>
  );
}
