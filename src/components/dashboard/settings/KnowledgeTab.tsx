'use client';

import { useState, useEffect, useCallback, type FormEvent } from 'react';
import { BookOpen, Plus, Trash2, Edit3, Check, Sparkles, FileText, Shield, Award, HelpCircle, Layers } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { PageSkeleton } from '@/components/ui/Feedback';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { errorMessage } from '@/lib/errors';

export interface KnowledgeItem {
  id: string;
  title: string;
  category: 'general' | 'policies' | 'staff' | 'pricing' | 'faq' | 'instructions';
  content: string;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

const CATEGORIES = [
  { id: 'all', label: 'All Knowledge' },
  { id: 'policies', label: 'Policies & Terms', icon: Shield },
  { id: 'staff', label: 'Staff & Bios', icon: Award },
  { id: 'instructions', label: 'Instructions & Care', icon: FileText },
  { id: 'pricing', label: 'Pricing & Packages', icon: Layers },
  { id: 'faq', label: 'Detailed FAQs', icon: HelpCircle },
  { id: 'general', label: 'General Knowledge', icon: BookOpen },
] as const;

export function KnowledgeTab() {
  const toast = useToast();
  const [items, setItems] = useState<KnowledgeItem[] | null>(null);
  const [filter, setFilter] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<KnowledgeItem | null>(null);
  const [busy, setBusy] = useState(false);

  const [draft, setDraft] = useState({
    title: '',
    category: 'general' as KnowledgeItem['category'],
    content: '',
    is_active: true,
  });

  const loadKnowledge = useCallback(async () => {
    try {
      const data = await api<{ items: KnowledgeItem[] }>('/api/knowledge');
      setItems(data.items);
    } catch (err) {
      toast.error(errorMessage(err));
      setItems([]);
    }
  }, [toast]);

  useEffect(() => {
    void loadKnowledge();
  }, [loadKnowledge]);

  function openCreate() {
    setEditingItem(null);
    setDraft({
      title: '',
      category: 'general',
      content: '',
      is_active: true,
    });
    setModalOpen(true);
  }

  function openEdit(item: KnowledgeItem) {
    setEditingItem(item);
    setDraft({
      title: item.title,
      category: item.category,
      content: item.content,
      is_active: item.is_active,
    });
    setModalOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);

    try {
      if (editingItem) {
        await api(`/api/knowledge/${editingItem.id}`, {
          method: 'PUT',
          body: draft,
        });
        toast.success('Knowledge document updated');
      } else {
        await api('/api/knowledge', {
          method: 'POST',
          body: draft,
        });
        toast.success('Knowledge document added to AI');
      }

      setModalOpen(false);
      await loadKnowledge();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm('Delete this knowledge document from the AI memory?')) return;

    try {
      await api(`/api/knowledge/${id}`, { method: 'DELETE' });
      toast.success('Knowledge document removed');
      setItems(prev => prev ? prev.filter(i => i.id !== id) : []);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  if (items === null) return <PageSkeleton />;

  const filtered = filter === 'all' ? items : items.filter(i => i.category === filter);

  return (
    <div className="space-y-5">
      <Card className="pb-5">
        <CardHeader
          icon={BookOpen}
          tint="purple"
          title="Business AI Knowledge Base"
          subtitle="Add custom policies, staff bios, procedures, and background knowledge your AI receptionist & Telegram bot understands."
          action={
            <Button size="sm" onClick={openCreate} className="bg-crimson hover:bg-crimson-bright text-white">
              <Plus className="mr-1.5 h-4 w-4" /> Add Knowledge
            </Button>
          }
        />

        <div className="px-5 pt-4">
          {/* Category Filter Pills */}
          <div className="flex flex-wrap gap-1.5 pb-4 border-b border-ink-750">
            {CATEGORIES.map(cat => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setFilter(cat.id)}
                className={cn(
                  'rounded-full px-3 py-1 text-xs font-medium transition',
                  filter === cat.id
                    ? 'bg-crimson text-white'
                    : 'bg-ink-800 text-gray-400 hover:bg-ink-750 hover:text-gray-200'
                )}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* List of Knowledge Documents */}
          {filtered.length === 0 ? (
            <div className="py-12 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-ink-800 text-muted">
                <BookOpen className="h-6 w-6" />
              </div>
              <h3 className="mt-3 text-sm font-semibold text-white">No knowledge documents yet</h3>
              <p className="mt-1 text-xs text-muted max-w-sm mx-auto">
                Teach your AI about specific warranties, doctor or mechanic bios, cancellation policies, or special instructions.
              </p>
              <Button size="sm" variant="secondary" onClick={openCreate} className="mt-4">
                <Plus className="mr-1 h-3.5 w-3.5" /> Add First Document
              </Button>
            </div>
          ) : (
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {filtered.map(item => (
                <div
                  key={item.id}
                  className="rounded-xl border border-ink-750 bg-ink-850 p-4 transition hover:border-ink-600 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="rounded bg-ink-750 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-muted">
                        {item.category}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="rounded p-1 text-gray-400 hover:bg-ink-700 hover:text-white"
                          title="Edit"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(item.id)}
                          className="rounded p-1 text-gray-400 hover:bg-crimson/20 hover:text-crimson-bright"
                          title="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <h4 className="mt-2 text-sm font-semibold text-white">{item.title}</h4>
                    <p className="mt-1 text-xs text-muted line-clamp-4 leading-relaxed whitespace-pre-wrap">
                      {item.content}
                    </p>
                  </div>
                  <div className="mt-3 pt-3 border-t border-ink-800 flex items-center justify-between text-[11px] text-gray-500">
                    <span className="flex items-center gap-1 text-emerald-400">
                      <Sparkles className="h-3 w-3" /> Grounded in AI
                    </span>
                    <span>{new Date(item.created_at).toLocaleDateString()}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <Modal
          open
          onClose={() => setModalOpen(false)}
          title={editingItem ? 'Edit Knowledge Document' : 'Add Knowledge Document'}
          subtitle="Information entered here is embedded into your AI receptionist, phone agent, and Telegram bot."
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <Field label="Document Title" hint="E.g. '12-Month Repair Warranty', 'Dr. Sarah Smith Specialties', or 'Late Arrival Policy'">
              <Input
                value={draft.title}
                onChange={e => setDraft({ ...draft, title: e.target.value })}
                placeholder="Title..."
                required
                minLength={2}
                maxLength={160}
              />
            </Field>

            <Field label="Category">
              <Select
                value={draft.category}
                onChange={e => setDraft({ ...draft, category: e.target.value as KnowledgeItem['category'] })}
              >
                <option value="general">General Knowledge</option>
                <option value="policies">Policies & Terms</option>
                <option value="staff">Staff & Bios</option>
                <option value="pricing">Pricing & Packages</option>
                <option value="instructions">Instructions & Aftercare</option>
                <option value="faq">Detailed FAQ</option>
              </Select>
            </Field>

            <Field
              label="Content & Details"
              hint="Write or paste your business text in natural language. The AI will cite and reference this accurately."
            >
              <Textarea
                rows={6}
                value={draft.content}
                onChange={e => setDraft({ ...draft, content: e.target.value })}
                placeholder="Paste policy text, doctor credentials, warranty terms, or details..."
                required
                minLength={10}
                maxLength={10000}
              />
            </Field>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setModalOpen(false)} disabled={busy}>
                Cancel
              </Button>
              <Button type="submit" loading={busy} className="bg-crimson hover:bg-crimson-bright text-white">
                <Check className="mr-1.5 h-4 w-4" /> {editingItem ? 'Save Changes' : 'Add to AI Memory'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
