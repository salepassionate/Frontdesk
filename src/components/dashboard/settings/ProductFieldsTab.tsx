'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Plus, RotateCcw, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Field, Input, Select } from '@/components/ui/Field';
import { PageSkeleton } from '@/components/ui/Feedback';
import { Modal } from '@/components/ui/Modal';
import { Toggle } from '@/components/ui/Toggle';
import { useToast } from '@/components/ui/Toast';
import { resetAttributes, type AiUse, type AttributeDefinition, type AttributeKind } from '@/components/dashboard/catalog/attributes';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';

// Settings › Product fields (db/configurable.sql): the fields products have. The AI reads them to search,
// compare and recommend. Stored product values are never touched by changing a field.

const KIND_LABELS: Record<AttributeKind, string> = {
  text: 'Text', choice: 'One choice', multi: 'Several choices', notes: 'Notes list', number: 'Number',
};
const AI_USES: { value: AiUse; label: string; hint: string }[] = [
  { value: 'filter', label: 'Filter', hint: 'The AI can narrow results by it (e.g. Gender, Type)' },
  { value: 'match', label: 'Match', hint: 'The AI looks for what the customer asks for in it (e.g. scent family, notes)' },
  { value: 'describe', label: 'Describe', hint: 'The AI tells the customer when asked' },
  { value: 'hidden', label: 'Hidden', hint: 'Only you see it' },
];
const MAX_OWN_FIELDS = 40;

type Draft = {
  label: string; label_am: string; kind: AttributeKind; options: string[]; help: string; ai_use: AiUse; headline: boolean; ai_template: string;
};
const EMPTY: Draft = { label: '', label_am: '', kind: 'text', options: [], help: '', ai_use: 'match', headline: false, ai_template: '' };

/** What the AI is shown for a field, in plain words. */
function example(draft: Draft) {
  const sample = draft.kind === 'number' ? '25' : draft.options.slice(0, draft.kind === 'multi' ? 2 : 1).join(', ') || 'an example';
  const name = draft.label.trim() || 'This field';
  const lines = [
    { filter: `The AI can narrow a search to products whose ${name} is "${sample}".`,
      match: `If the customer asks for "${sample}", the AI prefers products whose ${name} has it.`,
      describe: `When asked, the AI says: "${name}: ${sample}".`,
      hidden: 'The AI never sees this field.' }[draft.ai_use],
  ];
  if (draft.headline && draft.ai_use !== 'hidden') {
    const wording = draft.ai_template.includes('{value}') ? draft.ai_template.replace('{value}', sample) : sample;
    lines.push(`Next to the product name: "Product name (${wording})".`);
  }
  return lines;
}

export function ProductFieldsTab() {
  const toast = useToast();
  const [fields, setFields] = useState<AttributeDefinition[] | null>(null);
  const [editing, setEditing] = useState<{ field: AttributeDefinition | null; draft: Draft } | null>(null);
  const [deleting, setDeleting] = useState<AttributeDefinition | null>(null);
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    try { setFields((await api<{ attributes: AttributeDefinition[] }>('/api/catalog/attributes?all=1')).attributes); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }, [toast]);
  useEffect(() => { void load(); }, [load]);

  if (!fields) return <PageSkeleton />;

  async function patch(field: AttributeDefinition, body: object, success?: string) {
    setBusy(field.id);
    try {
      await api(`/api/catalog/attributes/${field.id}`, { method: 'PATCH', body });
      resetAttributes();
      if (success) toast.success(success);
      await load();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(''); }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    const { field, draft } = editing;
    setBusy('save');
    try {
      const body = { ...draft, options: draft.kind === 'choice' || draft.kind === 'multi' ? draft.options : [] };
      if (!field) await api('/api/catalog/attributes', { method: 'POST', body });
      else if (field.source === 'own') {
        await api(`/api/catalog/attributes/${field.id}`, {
          method: 'PATCH', body: { ...body, open_values: field.open_values.filter(value => body.options.includes(value)) },
        });
      } else await api(`/api/catalog/attributes/${field.id}`, { method: 'PATCH', body: { label_am: draft.label_am, ai_use: draft.ai_use, headline: draft.headline } });
      resetAttributes();
      toast.success(field ? 'Field saved' : `Field "${draft.label.trim()}" added`);
      setEditing(null);
      await load();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(''); }
  }

  async function remove(field: AttributeDefinition) {
    setDeleting(null);
    try {
      await api(`/api/catalog/attributes/${field.id}`, { method: 'DELETE' });
      resetAttributes();
      toast.success(field.source === 'own' ? `Field "${field.label}" removed` : `"${field.label}" is back to the standard setup`);
      await load();
    } catch (issue) { toast.error(errorMessage(issue)); }
  }

  const set = (change: Partial<Draft>) => setEditing(current => current && { ...current, draft: { ...current.draft, ...change } });
  const ownCount = fields.filter(field => field.source === 'own').length;
  const standardEdit = editing?.field && editing.field.source !== 'own';

  return (
    <div className="space-y-4">
      <Card className="pb-5">
        <CardHeader icon={SlidersHorizontal} tint="purple" title="Product fields"
          subtitle="The fields your products have. Your AI reads them to search, compare and recommend — so a field that matters to your customers should be 'Filter' or 'Match'."
          action={ownCount < MAX_OWN_FIELDS && <Button size="sm" onClick={() => setEditing({ field: null, draft: EMPTY })}><Plus className="h-3.5 w-3.5" /> Add a field</Button>} />
      </Card>
      {fields.length === 0 && <Card className="p-5 text-sm text-muted">No fields yet. Add the first one your products need.</Card>}
      {fields.map((field, index) => {
        const use = AI_USES.find(item => item.value === field.ai_use) ?? AI_USES[1];
        return (
          <Card key={field.id} className={cn('p-4', !field.enabled && 'opacity-60')}>
            <div className="flex flex-wrap items-center gap-3">
              <Toggle checked={field.enabled} disabled={busy === field.id} label={`${field.label} on`}
                onChange={value => void patch(field, { enabled: value }, value ? `${field.label} is on` : `${field.label} is off — products keep their values`)} />
              <div className="min-w-[140px] flex-1">
                <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-white">
                  {field.label}
                  <span className="rounded bg-ink-700 px-1.5 py-0.5 text-[10px] font-normal text-gray-300">{KIND_LABELS[field.kind]}</span>
                  {field.source !== 'own' && <span className="rounded bg-purple-500/15 px-1.5 py-0.5 text-[10px] font-normal text-purple-300">Standard</span>}
                </div>
                {field.label_am && <div className="text-xs text-muted">{field.label_am}</div>}
              </div>
              <div className="flex items-center gap-0.5">
                <button type="button" disabled={index === 0 || Boolean(busy)} onClick={() => void patch(field, { move: 'up' })} aria-label={`Move ${field.label} up`}
                  className="rounded-lg p-1.5 text-gray-400 hover:bg-ink-700 hover:text-white disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button>
                <button type="button" disabled={index === fields.length - 1 || Boolean(busy)} onClick={() => void patch(field, { move: 'down' })} aria-label={`Move ${field.label} down`}
                  className="rounded-lg p-1.5 text-gray-400 hover:bg-ink-700 hover:text-white disabled:opacity-30"><ArrowDown className="h-4 w-4" /></button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setEditing({
                  field, draft: { label: field.label, label_am: field.label_am, kind: field.kind, options: field.options, help: field.help,
                    ai_use: field.ai_use, headline: field.headline, ai_template: field.ai_template },
                })}>Edit</Button>
                {field.source === 'standard' ? null : (
                  <button type="button" onClick={() => setDeleting(field)} aria-label={field.source === 'own' ? `Delete ${field.label}` : `Reset ${field.label}`}
                    title={field.source === 'own' ? 'Delete' : 'Reset to the standard setup'}
                    className="rounded-lg p-1.5 text-crimson/80 hover:bg-crimson/10 hover:text-crimson-bright">
                    {field.source === 'own' ? <Trash2 className="h-4 w-4" /> : <RotateCcw className="h-4 w-4" />}
                  </button>
                )}
              </div>
            </div>
            <div className="mt-3 grid gap-3 border-t border-ink-700 pt-3 sm:grid-cols-[220px_1fr]">
              <Field label="How the AI uses it">
                <Select value={field.ai_use} disabled={busy === field.id} onChange={event => void patch(field, { ai_use: event.target.value })}>
                  {AI_USES.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
                </Select>
              </Field>
              <div className="flex flex-col justify-between gap-2">
                <p className="text-xs text-muted">{use.hint}</p>
                <label className="flex items-center gap-2 text-xs text-gray-300">
                  <Toggle checked={field.headline} disabled={busy === field.id} label={`Show ${field.label} next to the product name`}
                    onChange={value => void patch(field, { headline: value })} />
                  Show next to the product name
                </label>
              </div>
            </div>
          </Card>
        );
      })}

      {editing && (
        <Modal open onClose={() => setEditing(null)} size="lg" title={editing.field ? `Edit ${editing.field.label}` : 'Add a field'}
          subtitle={standardEdit ? 'A standard field: you can change how the AI uses it and its Amharic name.' : 'Something your products have, like Material or Warranty.'}
          footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button type="submit" form="field-form" loading={busy === 'save'}>Save field</Button></>}>
          <form id="field-form" onSubmit={save} className="grid gap-4 md:grid-cols-2">
            <Field label="Name" hint={editing.field && !standardEdit ? 'Products saved under the old name keep it in Additional details.' : undefined}>
              <Input value={editing.draft.label} onChange={event => set({ label: event.target.value })} maxLength={60} required disabled={Boolean(standardEdit)} placeholder="e.g. Material" />
            </Field>
            <Field label="Amharic name (optional)">
              <Input value={editing.draft.label_am} onChange={event => set({ label_am: event.target.value })} maxLength={60} />
            </Field>
            <Field label="Type" hint={editing.field ? "A field's type can't be changed after it is added." : undefined}>
              <Select value={editing.draft.kind} disabled={Boolean(editing.field)} onChange={event => set({ kind: event.target.value as AttributeKind })}>
                {Object.entries(KIND_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </Select>
            </Field>
            <Field label="Help text (optional)" hint="Shown under the field when adding a product.">
              <Input value={editing.draft.help} onChange={event => set({ help: event.target.value })} maxLength={200} disabled={Boolean(standardEdit)} placeholder="e.g. What it is made of" />
            </Field>
            {(editing.draft.kind === 'choice' || editing.draft.kind === 'multi') && (
              <div className="md:col-span-2">
                <OptionsEditor options={editing.draft.options} disabled={Boolean(standardEdit)} onChange={options => set({ options })} />
              </div>
            )}
            <Field label="How the AI uses it" hint={AI_USES.find(item => item.value === editing.draft.ai_use)?.hint}>
              <Select value={editing.draft.ai_use} onChange={event => set({ ai_use: event.target.value as AiUse })}>
                {AI_USES.map(item => <option key={item.value} value={item.value}>{item.label}</option>)}
              </Select>
            </Field>
            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-gray-300">Show next to the product name</span>
              <Toggle checked={editing.draft.headline} label="Show next to the product name" onChange={headline => set({ headline })} />
              {editing.draft.headline && !standardEdit && (
                <Input value={editing.draft.ai_template} onChange={event => set({ ai_template: event.target.value })} maxLength={120}
                  aria-label="Wording next to the name" placeholder='Wording (optional), e.g. made of {value}' />
              )}
            </div>
            <div className="rounded-xl border border-ink-700 bg-ink-850 px-4 py-3 md:col-span-2">
              <div className="label-caps mb-1">How the AI will see it</div>
              {example(editing.draft).map(line => <p key={line} className="text-xs text-gray-300">{line}</p>)}
            </div>
          </form>
        </Modal>
      )}
      <Modal open={Boolean(deleting)} onClose={() => setDeleting(null)} size="sm"
        title={deleting?.source === 'own' ? 'Delete field?' : 'Reset field?'}
        subtitle={deleting ? (deleting.source === 'own' ? `"${deleting.label}" will no longer appear on products.` : `"${deleting.label}" goes back to the standard setup.`) : ''}
        footer={<><Button variant="ghost" onClick={() => setDeleting(null)}>Cancel</Button><Button variant="danger" onClick={() => deleting && void remove(deleting)}>{deleting?.source === 'own' ? 'Delete' : 'Reset'}</Button></>}>
        <p className="text-sm text-gray-400">Values already saved on your products are kept.</p>
      </Modal>
    </div>
  );
}

/** Chips with an add box; typing or pasting "a, b, c" adds several at once. */
function OptionsEditor({ options, disabled, onChange }: { options: string[]; disabled: boolean; onChange: (options: string[]) => void }) {
  const [text, setText] = useState('');
  function add() {
    const added = text.split(/[,\n]/).map(part => part.trim()).filter(Boolean);
    if (!added.length) return;
    const known = new Set(options.map(option => option.toLowerCase()));
    const fresh = added.filter((option, at) => !known.has(option.toLowerCase()) && added.findIndex(other => other.toLowerCase() === option.toLowerCase()) === at);
    onChange([...options, ...fresh].slice(0, 30));
    setText('');
  }
  return (
    <div className="space-y-2">
      <span className="text-xs font-medium text-gray-300">Options (2 to 30)</span>
      <div className="flex flex-wrap gap-1.5">
        {options.map(option => (
          <span key={option} className="inline-flex items-center gap-1 rounded-full border border-ink-700 px-3 py-1 text-xs text-gray-200">
            {option}
            {!disabled && <button type="button" onClick={() => onChange(options.filter(item => item !== option))} aria-label={`Remove ${option}`} className="text-gray-400 hover:text-white"><X className="h-3 w-3" /></button>}
          </span>
        ))}
      </div>
      {!disabled && (
        <div className="flex gap-2">
          <Input value={text} maxLength={400} onChange={event => setText(event.target.value)} placeholder="Add an option, or paste a list: Leather, Cotton, Wool"
            onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); add(); } }} />
          <Button type="button" variant="secondary" onClick={add}>Add</Button>
        </div>
      )}
    </div>
  );
}
