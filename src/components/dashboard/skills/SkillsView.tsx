'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Clock, Info, Pencil, Plus, Trash2, Wand2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { EmptyState, PageSkeleton } from '@/components/ui/Feedback';
import { Field, Input, Textarea } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { Toggle } from '@/components/ui/Toggle';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { errorMessage } from '@/lib/errors';
import type { CustomTopic, Skill } from '@/lib/skills';

// AI Skills page (db/skills.sql): switch the platform's skills for this
// industry on or off, write the business's own details for each, and add
// custom topics. The receptionist only states facts written here or in the
// Catalog, Services and Knowledge Base.

type Data = { skills: Skill[]; custom: CustomTopic[] };

export function SkillsView() {
  const toast = useToast();
  const [data, setData] = useState<Data | null>(null);
  const [editing, setEditing] = useState<CustomTopic | 'new' | null>(null);

  const load = useCallback(async () => {
    try { setData(await api<Data>('/api/skills')); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }, [toast]);
  useEffect(() => { void load(); }, [load]);

  async function saveSkill(skill: Skill, change: Partial<Pick<Skill, 'enabled' | 'content'>>) {
    const next = { ...skill, ...change };
    setData(current => current && { ...current, skills: current.skills.map(item => (item.key === skill.key ? next : item)) });
    try {
      await api(`/api/skills/${skill.key}`, { method: 'PUT', body: { enabled: next.enabled, content: next.content } });
      if ('content' in change) toast.success(`${skill.title} saved`);
    } catch (issue) { toast.error(errorMessage(issue)); await load(); }
  }

  async function saveTopic(draft: Omit<CustomTopic, 'id'>, topic: CustomTopic | 'new') {
    try {
      if (topic === 'new') await api('/api/skills/custom', { method: 'POST', body: draft });
      else await api(`/api/skills/custom/${topic.id}`, { method: 'PUT', body: draft });
      toast.success(topic === 'new' ? 'Topic added' : 'Topic updated');
      setEditing(null);
      await load();
    } catch (issue) { toast.error(errorMessage(issue)); }
  }

  async function removeTopic(topic: CustomTopic) {
    setData(current => current && { ...current, custom: current.custom.filter(item => item.id !== topic.id) });
    try { await api(`/api/skills/custom/${topic.id}`, { method: 'DELETE' }); toast.success('Topic deleted'); }
    catch (issue) { toast.error(errorMessage(issue)); await load(); }
  }

  if (!data) return <PageSkeleton />;
  const available = data.skills.filter(skill => skill.status === 'available');
  const comingSoon = data.skills.filter(skill => skill.status === 'coming_soon');
  const categories = [...new Set(available.map(skill => skill.category))];
  const enabledCount = available.filter(skill => skill.enabled).length + data.custom.filter(topic => topic.enabled).length;

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <div className="flex items-start gap-3">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-blue-400" />
          <div className="text-sm text-gray-300">
            <div className="font-semibold text-white">Your AI only says what you tell it</div>
            Turn on the skills you want your receptionist to handle and write your own details for each. The AI uses these,
            your Catalog, Services and Knowledge Base — and never invents prices, dates or availability. If something is missing,
            it tells the caller it doesn&apos;t have that detail and offers to take a message. Changes apply to the next call.
          </div>
        </div>
      </Card>

      {available.length === 0 ? (
        <Card className="pb-2">
          <CardHeader icon={Wand2} title="AI Skills" subtitle="Ready-made skills for your industry are coming soon" />
          <EmptyState icon={Wand2} title="No ready-made skills yet" description="Add your own topics below — the AI will answer callers using exactly what you write." />
        </Card>
      ) : categories.map(category => (
        <Card key={category} className="pb-2">
          <CardHeader icon={Wand2} title={category} subtitle={category === categories[0] ? `${enabledCount} skills on` : undefined} />
          <ul className="mt-2 divide-y divide-ink-700">
            {available.filter(skill => skill.category === category).map(skill => (
              <SkillRow key={skill.key} skill={skill} onSave={change => saveSkill(skill, change)} />
            ))}
          </ul>
        </Card>
      ))}

      <Card className="pb-2">
        <CardHeader icon={Pencil} title="Your own topics" subtitle="Anything else callers ask about — the AI answers with exactly what you write"
          action={<Button size="sm" onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> Add Topic</Button>} />
        {data.custom.length === 0 ? (
          <EmptyState icon={Pencil} title="No custom topics" description="For example: parking for visitors, company background, partner banks, upcoming events" />
        ) : (
          <ul className="mt-2 divide-y divide-ink-700">
            {data.custom.map(topic => (
              <li key={topic.id} className="flex items-start gap-3 px-5 py-3.5">
                <div className="min-w-0 flex-1">
                  <div className={cn('text-sm font-medium', topic.enabled ? 'text-white' : 'text-gray-500')}>{topic.title}</div>
                  <p className="mt-0.5 line-clamp-2 text-xs text-muted">{topic.content}</p>
                </div>
                <button onClick={() => setEditing(topic)} aria-label="Edit topic" className="rounded-lg p-2 text-gray-500 hover:bg-ink-700 hover:text-white"><Pencil className="h-4 w-4" /></button>
                <button onClick={() => void removeTopic(topic)} aria-label="Delete topic" className="rounded-lg p-2 text-crimson/80 hover:bg-crimson/10 hover:text-crimson-bright"><Trash2 className="h-4 w-4" /></button>
                <Toggle checked={topic.enabled} label={`${topic.title} on or off`}
                  onChange={enabled => void saveTopic({ title: topic.title, content: topic.content, enabled }, topic)} />
              </li>
            ))}
          </ul>
        )}
      </Card>

      {comingSoon.length > 0 && (
        <Card className="pb-2">
          <CardHeader icon={Clock} tint="blue" title="Coming soon" subtitle="More skills on the way for your industry" />
          <ul className="mt-2 grid gap-3 px-5 pb-3 md:grid-cols-2">
            {comingSoon.map(skill => (
              <li key={skill.key} className="rounded-xl border border-ink-700 bg-ink-850 p-3.5 opacity-70">
                <div className="flex items-center gap-2 text-sm font-medium text-white">{skill.title}
                  <span className="rounded-full bg-blue-500/10 px-2 py-0.5 text-[10px] text-blue-300">Coming soon</span></div>
                <p className="mt-1 text-xs text-muted">{skill.description}</p>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {editing && <TopicModal topic={editing} onClose={() => setEditing(null)} onSave={draft => saveTopic(draft, editing)} />}
    </div>
  );
}

function SkillRow({ skill, onSave }: { skill: Skill; onSave: (change: Partial<Pick<Skill, 'enabled' | 'content'>>) => Promise<void> }) {
  const [content, setContent] = useState(skill.content);
  const [busy, setBusy] = useState(false);
  const dirty = content.trim() !== skill.content;

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try { await onSave({ content: content.trim() }); } finally { setBusy(false); }
  }

  return (
    <li className="px-5 py-4">
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1">
          <div className={cn('text-sm font-semibold', skill.enabled ? 'text-white' : 'text-gray-400')}>{skill.title}</div>
          <p className="mt-0.5 text-xs text-muted">{skill.description}</p>
        </div>
        <Toggle checked={skill.enabled} label={`${skill.title} on or off`} onChange={enabled => void onSave({ enabled })} />
      </div>
      {skill.enabled && skill.content_label && (
        <form onSubmit={save} className="mt-3 space-y-2">
          <Field label={skill.content_label}>
            <Textarea rows={3} value={content} onChange={event => setContent(event.target.value)} maxLength={4000} placeholder={`e.g. ${skill.content_example}`} />
          </Field>
          {!content.trim() && !skill.content_label.includes('optional') && (
            <p className="text-xs text-amber-300/90">Empty: the AI only uses what your Catalog and Knowledge Base say, and offers to take a message for anything else.</p>
          )}
          <div className="flex items-center gap-2">
            <Button type="submit" size="sm" loading={busy} disabled={!dirty}>Save</Button>
            {!content.trim() && skill.content_example && (
              <Button type="button" size="sm" variant="ghost" onClick={() => setContent(skill.content_example)}>Start from the example</Button>
            )}
          </div>
        </form>
      )}
    </li>
  );
}

function TopicModal({ topic, onClose, onSave }: {
  topic: CustomTopic | 'new'; onClose: () => void; onSave: (draft: Omit<CustomTopic, 'id'>) => Promise<void>;
}) {
  const [draft, setDraft] = useState(topic === 'new' ? { title: '', content: '', enabled: true } : { title: topic.title, content: topic.content, enabled: topic.enabled });
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try { await onSave(draft); } finally { setBusy(false); }
  }
  return (
    <Modal open onClose={onClose} title={topic === 'new' ? 'Add Topic' : 'Edit Topic'} subtitle="The AI answers callers with exactly what you write here"
      footer={<>
        <Button variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
        <Button type="submit" form="topic-form" loading={busy}>Save</Button>
      </>}>
      <form id="topic-form" onSubmit={submit} className="space-y-4">
        <Field label={<>Topic <span className="text-crimson-bright">*</span></>}>
          <Input value={draft.title} onChange={event => setDraft({ ...draft, title: event.target.value })} required maxLength={120} autoFocus placeholder="e.g. Visitor parking" />
        </Field>
        <Field label={<>What the AI should tell callers <span className="text-crimson-bright">*</span></>}>
          <Textarea rows={5} value={draft.content} onChange={event => setDraft({ ...draft, content: event.target.value })} required maxLength={4000}
            placeholder="e.g. Free visitor parking is available in the basement of Noah Centrum. Tell the guard you are visiting the sales office." />
        </Field>
      </form>
    </Modal>
  );
}
