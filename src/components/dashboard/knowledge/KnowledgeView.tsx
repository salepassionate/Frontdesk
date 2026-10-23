'use client';

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Check, CheckCircle2, ChevronDown, CircleHelp, Lightbulb, Pencil, Plus, Search, Sparkles, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { EmptyState, PageSkeleton } from '@/components/ui/Feedback';
import { Field, Input, Textarea } from '@/components/ui/Field';
import { AiAssist } from '@/components/ui/AiAssist';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { useDashboard } from '@/components/dashboard/DashboardContext';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { errorMessage } from '@/lib/errors';
import { FAQ_TEMPLATES, type FaqTemplate } from '@/constants/presets';
import type { IndustryId } from '@/constants';

// Knowledge Base page (docs/APP_SPEC.md C16): the business's FAQs + industry FAQ templates.

type Faq = { id: string; question: string; answer: string; category: string; template_key: string };
type FaqDraft = Pick<Faq, 'question' | 'answer' | 'category'>;
const NO_TEMPLATES: FaqTemplate[] = [];

export function KnowledgeView() {
  const toast = useToast();
  const { business } = useDashboard();
  const [faqs, setFaqs] = useState<Faq[] | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [editing, setEditing] = useState<Faq | 'new' | null>(null);

  const load = useCallback(async () => {
    try { setFaqs((await api<{ faqs: Faq[] }>('/api/faqs')).faqs); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }, [toast]);
  useEffect(() => { void load(); }, [load]);

  async function save(draft: FaqDraft) {
    try {
      if (editing === 'new') await api('/api/faqs', { method: 'POST', body: draft });
      else if (editing) await api(`/api/faqs/${editing.id}`, { method: 'PUT', body: draft });
      toast.success(editing === 'new' ? 'FAQ added' : 'FAQ updated');
      setEditing(null);
      await load();
    } catch (issue) { toast.error(errorMessage(issue)); }
  }

  async function remove(faq: Faq) {
    setFaqs(list => list?.filter(item => item.id !== faq.id) ?? null);
    try { await api(`/api/faqs/${faq.id}`, { method: 'DELETE' }); toast.success('FAQ deleted'); }
    catch (issue) { toast.error(errorMessage(issue)); await load(); }
  }

  if (!faqs) return <PageSkeleton />;

  return (
    <div className="space-y-5">
      <Card className="pb-2">
        <CardHeader icon={Lightbulb} title="Knowledge Base" subtitle={`${faqs.length} Q&A pairs training your AI`}
          action={<Button size="sm" onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> Custom FAQ</Button>} />
        {faqs.length === 0 ? (
          <EmptyState icon={CircleHelp} title="No FAQs yet" description="Add common client questions so your AI can provide accurate information on every call" />
        ) : (
          <ul className="mt-4 divide-y divide-ink-700">
            {faqs.map(faq => (
              <li key={faq.id} className="px-5 py-3.5">
                <div className="flex items-center gap-3">
                  <CircleHelp className="h-4 w-4 shrink-0 text-crimson-bright" />
                  <button onClick={() => setExpanded(expanded === faq.id ? null : faq.id)} className="min-w-0 flex-1 truncate text-left text-sm font-medium text-white">{faq.question}</button>
                  {faq.category && <span className="hidden rounded-full bg-crimson/10 px-2.5 py-0.5 text-[11px] text-crimson-bright/90 sm:inline">{faq.category}</span>}
                  <button onClick={() => setEditing(faq)} aria-label="Edit FAQ" className="rounded-lg p-2 text-gray-500 hover:bg-ink-700 hover:text-white"><Pencil className="h-4 w-4" /></button>
                  <button onClick={() => void remove(faq)} aria-label="Delete FAQ" className="rounded-lg p-2 text-crimson/80 hover:bg-crimson/10 hover:text-crimson-bright"><Trash2 className="h-4 w-4" /></button>
                  <button onClick={() => setExpanded(expanded === faq.id ? null : faq.id)} aria-label={expanded === faq.id ? 'Collapse' : 'Expand'} className="rounded-lg p-2 text-gray-500 hover:bg-ink-700">
                    <ChevronDown className={cn('h-4 w-4 transition', expanded === faq.id && 'rotate-180')} />
                  </button>
                </div>
                {expanded === faq.id && <p className="mt-2 pl-7 text-sm leading-relaxed text-gray-400">{faq.answer}</p>}
              </li>
            ))}
          </ul>
        )}
      </Card>
      <FaqTemplates industry={(business?.industry_id ?? 'other') as IndustryId}
        added={new Set(faqs.map(item => item.template_key).filter(Boolean))} onAdded={load} />
      {editing && <FaqModal faq={editing} onClose={() => setEditing(null)} onSave={save} />}
    </div>
  );
}

function FaqModal({ faq, onClose, onSave }: { faq: Faq | 'new'; onClose: () => void; onSave: (draft: FaqDraft) => Promise<void> }) {
  const [draft, setDraft] = useState<FaqDraft>(faq === 'new' ? { question: '', answer: '', category: '' } : faq);
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try { await onSave(draft); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title={faq === 'new' ? 'Add Custom FAQ' : 'Edit FAQ'}
      footer={<>
        <Button variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button type="submit" form="faq-form" loading={busy}>Save</Button>
      </>}>
      <form id="faq-form" onSubmit={submit} className="space-y-4">
        <Field label={<>Question <span className="text-crimson-bright">*</span></>}>
          <Input value={draft.question} onChange={event => setDraft({ ...draft, question: event.target.value })} required maxLength={300} autoFocus />
        </Field>
        <Field label={<>Answer <span className="text-crimson-bright">*</span></>}>
          <Textarea rows={4} value={draft.answer} onChange={event => setDraft({ ...draft, answer: event.target.value })} required maxLength={2000} />
        </Field>
        <div className="-mt-2 flex flex-wrap gap-2">
          <AiAssist task="improve_text" label="Improve answer" acceptLabel="Use this answer"
            getInputs={() => (!draft.answer.trim() ? 'Write the answer first, then the AI can improve it.' : {
              field: 'FAQ answer', text: draft.answer, instruction: `Answer this customer question clearly and politely: ${draft.question.slice(0, 200)}`,
            })}
            onAccept={result => setDraft({ ...draft, answer: result.text ?? draft.answer })} />
        </div>
        <Field label="Category (optional)">
          <Input value={draft.category} onChange={event => setDraft({ ...draft, category: event.target.value })} maxLength={80} />
        </Field>
      </form>
    </Modal>
  );
}

function FaqTemplates({ industry, added, onAdded }: { industry: IndustryId; added: Set<string>; onAdded: () => Promise<void> }) {
  const toast = useToast();
  const templates = FAQ_TEMPLATES[industry] ?? NO_TEMPLATES;
  const [open, setOpen] = useState(true);
  const [search, setSearch] = useState('');
  const [topic, setTopic] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [preview, setPreview] = useState<FaqTemplate | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const topics = useMemo(() => {
    const counts = new Map<string, number>();
    for (const template of templates) counts.set(template.topic, (counts.get(template.topic) ?? 0) + 1);
    return [...counts.entries()];
  }, [templates]);

  const term = search.trim().toLowerCase();
  const visible = templates.filter(template => (!topic || template.topic === topic) && (!term || template.question.toLowerCase().includes(term)));
  const groups = topics.map(([name]) => ({ name, items: visible.filter(template => template.topic === name) })).filter(group => group.items.length);

  async function add(keys: string[], marker: string) {
    setBusy(marker);
    try {
      const { added: count } = await api<{ added: number }>('/api/faqs/templates', { method: 'POST', body: { keys } });
      toast.success(count === 1 ? 'FAQ added' : `${count} FAQs added`);
      setSelected(new Set());
      await onAdded();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(null); }
  }

  function toggleGroup(keys: string[]) {
    const available = keys.filter(key => !added.has(key));
    const all = available.every(key => selected.has(key));
    setSelected(current => {
      const next = new Set(current);
      for (const key of available) { if (all) next.delete(key); else next.add(key); }
      return next;
    });
  }

  if (!templates.length) return null;

  return (
    <Card className="pb-5">
      <CardHeader icon={Sparkles} title="FAQ Templates" subtitle={`${templates.length} pre-written Q&As across ${topics.length} topics — add in one click`}
        action={
          <div className="flex items-center gap-2">
            {selected.size > 0 && <>
              <button onClick={() => setSelected(new Set())} className="text-xs text-gray-400 hover:text-white">Clear selection</button>
              <Button size="sm" loading={busy === 'bulk'} onClick={() => void add([...selected], 'bulk')}><Plus className="h-4 w-4" /> Add {selected.size} Selected</Button>
            </>}
            <button onClick={() => setOpen(!open)} aria-label={open ? 'Collapse' : 'Expand'} className="rounded-lg p-1.5 text-gray-400 hover:bg-ink-700">
              <ChevronDown className={cn('h-4 w-4 transition', !open && '-rotate-90')} />
            </button>
          </div>
        } />
      {open && (
        <div className="space-y-5 px-5 pt-5">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
            <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search questions..." className="field pl-10" />
          </label>
          <div className="flex flex-wrap gap-2">
            {[[null, templates.length] as const, ...topics].map(([name, count]) => (
              <button key={name ?? 'all'} onClick={() => setTopic(name)}
                className={cn('rounded-full px-3 py-1.5 text-xs font-medium transition',
                  topic === name ? 'bg-crimson text-white' : 'bg-ink-750 text-gray-400 hover:text-gray-200')}>
                {name ?? 'All Topics'} · {count}
              </button>
            ))}
          </div>
          {groups.map(group => {
            const keys = group.items.map(item => item.key);
            const available = keys.filter(key => !added.has(key));
            const allSelected = available.length > 0 && available.every(key => selected.has(key));
            return (
              <div key={group.name}>
                <div className="mb-2 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <Lightbulb className="h-4 w-4 text-crimson-bright" /> {group.name}
                    <span className="text-xs font-bold text-crimson-bright">{group.items.length}</span>
                  </div>
                  {available.length > 0 && (
                    <button onClick={() => toggleGroup(keys)}
                      className={cn('rounded-full px-2.5 py-1 text-xs', allSelected ? 'bg-crimson/15 text-crimson-bright' : 'text-gray-400 hover:text-white')}>
                      {allSelected ? 'Deselect all' : 'Select all'}
                    </button>
                  )}
                </div>
                <ul className="divide-y divide-ink-700 rounded-xl border border-ink-700 bg-ink-850">
                  {group.items.map(template => {
                    const isAdded = added.has(template.key);
                    const isSelected = selected.has(template.key);
                    return (
                      <li key={template.key} className={cn('flex items-center gap-3 px-4 py-3', isSelected && 'bg-crimson/10')}>
                        <button type="button" disabled={isAdded} aria-label={isSelected ? 'Unselect' : 'Select'}
                          onClick={() => setSelected(current => {
                            const next = new Set(current);
                            if (next.has(template.key)) next.delete(template.key); else next.add(template.key);
                            return next;
                          })}>
                          {isSelected ? <CheckCircle2 className="h-5 w-5 fill-crimson text-ink-900" />
                            : isAdded ? <CheckCircle2 className="h-5 w-5 text-crimson-bright" />
                            : <span className="block h-5 w-5 rounded-full border border-ink-600" />}
                        </button>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm text-white">{template.question}</div>
                          {isAdded && <div className="mt-0.5 flex items-center gap-1 text-[11px] text-crimson-bright"><Check className="h-3 w-3" /> In your knowledge base</div>}
                        </div>
                        <Button size="sm" variant="ghost" onClick={() => setPreview(template)}>Preview</Button>
                        {!isAdded && (
                          <Button size="sm" loading={busy === template.key} onClick={() => void add([template.key], template.key)}>
                            <Plus className="h-3.5 w-3.5" /> Add
                          </Button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
          {!groups.length && <p className="text-sm text-muted">No questions match your search.</p>}
        </div>
      )}
      {preview && (
        <Modal open onClose={() => setPreview(null)} title={preview.question} subtitle={preview.topic} size="sm"
          footer={<>
            <Button variant="ghost" onClick={() => setPreview(null)}>Close</Button>
            {!added.has(preview.key) && <Button onClick={() => { void add([preview.key], preview.key); setPreview(null); }}><Plus className="h-4 w-4" /> Add</Button>}
          </>}>
          <p className="text-sm leading-relaxed text-gray-300">{preview.answer}</p>
        </Modal>
      )}
    </Card>
  );
}
