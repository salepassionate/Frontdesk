'use client';

import { useState } from 'react';
import {
  Layers, Plus, Eye, Bot, HelpCircle, Package, Save,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { StatusPill } from '@/components/ui/StatusPill';
import { Tabs } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { AdminHeader, DataTable, Loading, Pills, SearchBox, Stat, matches, money, useAdmin } from './AdminKit';
import { IndustryIcon } from '@/components/ui/IndustryIcon';

export type TemplateSummary = {
  id: string;
  name: string;
  emoji: string;
  description: string;
  category: string;
  chat_mode: string;
  is_active: boolean;
  custom_terms: Record<string, string>;
  services_count: number;
  faqs_count: number;
  agents_count: number;
  created_at: string;
};

type TemplateDetail = {
  template: TemplateSummary;
  services: {
    id: string;
    name: string;
    duration_minutes: number;
    price: number;
    description: string | null;
    is_popular: boolean;
    sort_order: number;
    images?: string[];
  }[];
  faqs: {
    id: string;
    question: string;
    answer: string;
    topic: string;
    sort_order: number;
  }[];
  agents: {
    id: string;
    name: string;
    voice: string;
    personality: string;
    greeting: string;
    system_prompt: string;
    agent_role: string;
    sales_style: string;
    sales_goal: string;
  }[];
};

type Stats = {
  total_templates: number;
  active_templates: number;
  total_services: number;
  total_faqs: number;
};

export function AdminTemplates() {
  const toast = useToast();
  const [data, load] = useAdmin<{ templates: TemplateSummary[]; stats: Stats }>('templates');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [detailData, setDetailData] = useState<TemplateDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [activeTab, setActiveTab] = useState<'services' | 'faqs' | 'agent' | 'terms'>('services');
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // New Template form state
  const [newId, setNewId] = useState('');
  const [newName, setNewName] = useState('');
  const [newEmoji, setNewEmoji] = useState('🏢');
  const [newCategory, setNewCategory] = useState('services');
  const [newDescription, setNewDescription] = useState('');
  const [newCustomerTerm, setNewCustomerTerm] = useState('Customer');
  const [newApptTerm, setNewApptTerm] = useState('Appointment');

  if (!data) return <Loading />;

  const categories = ['all', ...Array.from(new Set(data.templates.map((t) => t.category || 'services')))];

  const filtered = data.templates.filter((t) => {
    if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
    return matches(search, t.name, t.id, t.description, t.category);
  });

  async function openDetail(id: string) {
    setSelectedTemplateId(id);
    setLoadingDetail(true);
    try {
      const res = await api<TemplateDetail>(`/api/admin/templates/${id}`);
      setDetailData(res);
      setActiveTab('services');
    } catch (err) {
      toast.error(errorMessage(err));
      setSelectedTemplateId(null);
    } finally {
      setLoadingDetail(false);
    }
  }

  async function toggleActive(template: TemplateSummary, event?: React.MouseEvent) {
    event?.stopPropagation();
    setTogglingId(template.id);
    try {
      await api(`/api/admin/templates/${template.id}`, {
        method: 'PATCH',
        body: { is_active: !template.is_active },
      });
      toast.success(`${template.name} is now ${!template.is_active ? 'active' : 'inactive'}`);
      await load();
      if (detailData && detailData.template.id === template.id) {
        setDetailData({
          ...detailData,
          template: { ...detailData.template, is_active: !template.is_active },
        });
      }
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setTogglingId(null);
    }
  }

  async function handleCreateTemplate(e: React.FormEvent) {
    e.preventDefault();
    if (!newId.trim() || !newName.trim()) {
      toast.error('Identifier and Name are required');
      return;
    }
    setCreating(true);
    try {
      await api('/api/admin/templates', {
        method: 'POST',
        body: {
          id: newId.trim().toLowerCase(),
          name: newName.trim(),
          emoji: newEmoji.trim() || '🏢',
          category: newCategory,
          description: newDescription.trim(),
          custom_terms: {
            customer: newCustomerTerm.trim() || 'Customer',
            customers: `${newCustomerTerm.trim() || 'Customer'}s`,
            appointment: newApptTerm.trim() || 'Appointment',
            appointments: `${newApptTerm.trim() || 'Appointment'}s`,
          },
        },
      });
      toast.success(`Created industry template "${newName}"`);
      setIsNewModalOpen(false);
      // Reset form
      setNewId('');
      setNewName('');
      setNewEmoji('🏢');
      setNewDescription('');
      await load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-4">
      <AdminHeader
        icon={Layers}
        title="Industry Templates Studio"
        count={data.templates.length}
        subtitle="Database-backed vertical blueprints powering multi-tenant onboarding, services, and Telegram AI"
        action={
          <Button onClick={() => setIsNewModalOpen(true)}>
            <Plus className="h-4 w-4" /> Add Vertical Template
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Total Industry Verticals" value={data.stats.total_templates} tint="brand" hint="PostgreSQL blueprints" />
        <Stat label="Active in Onboarding" value={data.stats.active_templates} tint="green" hint="Available to signups" />
        <Stat label="Starter Services Catalog" value={data.stats.total_services} tint="purple" hint="Default offerings" />
        <Stat label="Starter FAQs Knowledge" value={data.stats.total_faqs} tint="blue" hint="AI grounded answers" />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Pills
          value={categoryFilter}
          onChange={setCategoryFilter}
          options={categories.map((c) => ({
            id: c,
            label: c === 'all' ? 'All Verticals' : c[0].toUpperCase() + c.slice(1),
            count: c === 'all' ? data.templates.length : data.templates.filter((t) => t.category === c).length,
          }))}
        />
        <div className="w-full sm:w-72">
          <SearchBox value={search} onChange={setSearch} placeholder="Search industry, ID, terms..." />
        </div>
      </div>

      <DataTable
        rows={filtered}
        keyOf={(t) => t.id}
        empty="No industry templates match your search criteria"
        columns={[
          {
            label: 'Industry Template',
            render: (t) => (
              <div
                onClick={() => void openDetail(t.id)}
                className="group flex cursor-pointer items-center gap-3 hover:opacity-90"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand/15 text-brand-bright border border-ink-700">
                  <IndustryIcon id={t.id} className="h-5 w-5" />
                </span>
                <div>
                  <div className="font-semibold text-white group-hover:text-brand-bright flex items-center gap-2">
                    {t.name}
                    <span className="text-[11px] font-mono font-normal text-muted">({t.id})</span>
                  </div>
                  <div className="text-xs text-muted line-clamp-1 max-w-sm">{t.description || 'No description provided'}</div>
                </div>
              </div>
            ),
          },
          {
            label: 'Category',
            render: (t) => (
              <StatusPill tone="blue" className="normal-case">
                {t.category || 'services'}
              </StatusPill>
            ),
          },
          {
            label: 'Starter Services',
            render: (t) => (
              <span className="inline-flex items-center gap-1.5 text-xs text-gray-300">
                <Package className="h-3.5 w-3.5 text-muted" />
                <span className="font-medium text-white">{t.services_count}</span> services
              </span>
            ),
          },
          {
            label: 'Starter FAQs',
            render: (t) => (
              <span className="inline-flex items-center gap-1.5 text-xs text-gray-300">
                <HelpCircle className="h-3.5 w-3.5 text-muted" />
                <span className="font-medium text-white">{t.faqs_count}</span> FAQs
              </span>
            ),
          },
          {
            label: 'AI Persona',
            render: (t) => (
              <span className="inline-flex items-center gap-1.5 text-xs text-gray-300">
                <Bot className="h-3.5 w-3.5 text-muted" />
                <span className="font-medium text-white">{t.agents_count}</span> persona
              </span>
            ),
          },
          {
            label: 'Status',
            render: (t) => (
              <button
                type="button"
                disabled={togglingId === t.id}
                onClick={(e) => void toggleActive(t, e)}
                className="transition hover:opacity-80"
                title="Click to toggle active status"
              >
                <StatusPill status={t.is_active ? 'active' : 'inactive'} dot>
                  {t.is_active ? 'Active' : 'Disabled'}
                </StatusPill>
              </button>
            ),
          },
          {
            label: '',
            render: (t) => (
              <Button size="sm" variant="secondary" onClick={() => void openDetail(t.id)}>
                <Eye className="h-3.5 w-3.5 mr-1" /> Inspect
              </Button>
            ),
          },
        ]}
      />

      {/* DETAIL MODAL */}
      <Modal
        open={Boolean(selectedTemplateId)}
        onClose={() => {
          setSelectedTemplateId(null);
          setDetailData(null);
        }}
        size="xl"
        title={
          detailData ? (
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand/15 text-brand-bright"><IndustryIcon id={detailData.template.id} className="h-5 w-5" /></span>
              <div>
                <div className="flex items-center gap-2">
                  <span>{detailData.template.name}</span>
                  <StatusPill status={detailData.template.is_active ? 'active' : 'inactive'}>
                    {detailData.template.is_active ? 'Active' : 'Disabled'}
                  </StatusPill>
                </div>
                <div className="text-xs font-mono font-normal text-muted">id: {detailData.template.id}</div>
              </div>
            </div>
          ) : (
            'Template Inspector'
          )
        }
        subtitle={detailData?.template.description || 'Inspect starter services, knowledge FAQs, and Telegram AI receptionist persona.'}
        footer={
          detailData && (
            <div className="flex items-center justify-between w-full">
              <button
                type="button"
                onClick={() => void toggleActive(detailData.template)}
                className="text-xs font-medium text-gray-400 hover:text-white"
              >
                Toggle {detailData.template.is_active ? 'Disable' : 'Activate'} Vertical
              </button>
              <Button variant="secondary" onClick={() => setSelectedTemplateId(null)}>
                Close
              </Button>
            </div>
          )
        }
      >
        {loadingDetail || !detailData ? (
          <div className="flex justify-center py-16">
            <Loading />
          </div>
        ) : (
          <div className="space-y-4">
            <Tabs
              value={activeTab}
              onChange={(tab) => setActiveTab(tab as typeof activeTab)}
              tabs={[
                { id: 'services', label: `Starter Services (${detailData.services.length})` },
                { id: 'faqs', label: `Knowledge FAQs (${detailData.faqs.length})` },
                { id: 'agent', label: 'AI Agent Persona' },
                { id: 'terms', label: 'Schema & Terminology' },
              ]}
            />

            {/* TAB 1: SERVICES */}
            {activeTab === 'services' && (
              <div className="space-y-3">
                <div className="text-xs text-muted">
                  These services are seeded automatically when a business chooses this vertical during onboarding.
                </div>
                <div className="space-y-2 max-h-[50vh] overflow-y-auto pr-1">
                  {detailData.services.map((service) => (
                    <div
                      key={service.id}
                      className="rounded-lg border border-ink-700 bg-ink-750/70 p-3.5 flex items-start justify-between gap-4"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-white text-sm">{service.name}</span>
                          {service.is_popular && <StatusPill tone="amber">Popular</StatusPill>}
                          {service.images && service.images.length > 0 && (
                            <StatusPill tone="blue">{service.images.length} Photos</StatusPill>
                          )}
                        </div>
                        {service.description && (
                          <p className="mt-1 text-xs text-gray-400 line-clamp-2">{service.description}</p>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-sm font-semibold text-white">{money(service.price)}</div>
                        <div className="text-xs text-muted">{service.duration_minutes} min</div>
                      </div>
                    </div>
                  ))}
                  {detailData.services.length === 0 && (
                    <div className="text-center py-8 text-sm text-muted">No starter services configured.</div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: FAQS */}
            {activeTab === 'faqs' && (
              <div className="space-y-3">
                <div className="text-xs text-muted">
                  Knowledge base Q&As injected into the Telegram AI bot for instant customer inquiry answers.
                </div>
                <div className="space-y-2 max-h-[50vh] overflow-y-auto pr-1">
                  {detailData.faqs.map((faq) => (
                    <div key={faq.id} className="rounded-lg border border-ink-700 bg-ink-750/70 p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-white text-sm">Q: {faq.question}</span>
                        {faq.topic && <StatusPill tone="purple">{faq.topic}</StatusPill>}
                      </div>
                      <p className="mt-1.5 text-xs text-gray-300 whitespace-pre-wrap">A: {faq.answer}</p>
                    </div>
                  ))}
                  {detailData.faqs.length === 0 && (
                    <div className="text-center py-8 text-sm text-muted">No starter FAQs configured.</div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 3: AI AGENT PERSONA */}
            {activeTab === 'agent' && (
              <div className="space-y-4">
                {detailData.agents.length > 0 ? (
                  detailData.agents.map((agent) => (
                    <div key={agent.id} className="space-y-3">
                      <div className="rounded-lg border border-ink-700 bg-ink-750/70 p-4 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Bot className="h-5 w-5 text-brand-bright" />
                            <span className="font-semibold text-white text-base">{agent.name}</span>
                            <span className="text-xs text-muted">(Voice: {agent.voice})</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <StatusPill tone="blue">{agent.agent_role}</StatusPill>
                            <StatusPill tone="amber">{agent.sales_style}</StatusPill>
                            <StatusPill tone="green">Goal: {agent.sales_goal}</StatusPill>
                          </div>
                        </div>

                        <div>
                          <div className="text-xs font-semibold text-gray-400 mb-1">Telegram Greeting Message:</div>
                          <div className="rounded-md bg-ink-850 p-2.5 text-xs text-gray-200 border border-ink-700 italic">
                            &quot;{agent.greeting}&quot;
                          </div>
                        </div>

                        <div>
                          <div className="text-xs font-semibold text-gray-400 mb-1">AI System Prompt Blueprint:</div>
                          <pre className="rounded-md bg-ink-850 p-3 text-xs text-gray-300 font-mono overflow-x-auto max-h-48 whitespace-pre-wrap border border-ink-700">
                            {agent.system_prompt}
                          </pre>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8 text-sm text-muted">No agent persona configured.</div>
                )}
              </div>
            )}

            {/* TAB 4: SCHEMA & TERMINOLOGY */}
            {activeTab === 'terms' && (
              <div className="space-y-4">
                <div className="text-xs text-muted">
                  Custom domain terminology automatically adapted across the tenant&apos;s UI and Telegram bot.
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-ink-700 bg-ink-750/70 p-3">
                    <div className="text-xs text-muted">Customer Singular</div>
                    <div className="text-sm font-semibold text-white mt-1">
                      {detailData.template.custom_terms?.customer || 'Customer'}
                    </div>
                  </div>
                  <div className="rounded-lg border border-ink-700 bg-ink-750/70 p-3">
                    <div className="text-xs text-muted">Customer Plural</div>
                    <div className="text-sm font-semibold text-white mt-1">
                      {detailData.template.custom_terms?.customers || 'Customers'}
                    </div>
                  </div>
                  <div className="rounded-lg border border-ink-700 bg-ink-750/70 p-3">
                    <div className="text-xs text-muted">Appointment / Visit Singular</div>
                    <div className="text-sm font-semibold text-white mt-1">
                      {detailData.template.custom_terms?.appointment || 'Appointment'}
                    </div>
                  </div>
                  <div className="rounded-lg border border-ink-700 bg-ink-750/70 p-3">
                    <div className="text-xs text-muted">Appointment / Visit Plural</div>
                    <div className="text-sm font-semibold text-white mt-1">
                      {detailData.template.custom_terms?.appointments || 'Appointments'}
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border border-ink-700 bg-ink-850 p-3">
                  <div className="text-xs font-semibold text-gray-400 mb-1">Raw Schema JSON:</div>
                  <pre className="text-[11px] font-mono text-gray-300 overflow-x-auto">
                    {JSON.stringify(detailData.template.custom_terms || {}, null, 2)}
                  </pre>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* CREATE NEW TEMPLATE MODAL */}
      <Modal
        open={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        size="md"
        title="Add Industry Template"
        subtitle="Create a new schema-driven industry blueprint in PostgreSQL"
        footer={
          <div className="flex items-center justify-end gap-2 w-full">
            <Button variant="secondary" onClick={() => setIsNewModalOpen(false)}>
              Cancel
            </Button>
            <Button loading={creating} onClick={(e) => void handleCreateTemplate(e)}>
              <Save className="h-4 w-4" /> Save Template
            </Button>
          </div>
        }
      >
        <form onSubmit={(e) => void handleCreateTemplate(e)} className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <Field label="Template Identifier (Slug)" hint="Unique, lowercase letters and underscores">
                <Input
                  value={newId}
                  onChange={(e) => setNewId(e.target.value)}
                  placeholder="e.g. veterinary_care"
                  required
                />
              </Field>
            </div>
            <div>
              <Field label="Emoji">
                <Input
                  value={newEmoji}
                  onChange={(e) => setNewEmoji(e.target.value)}
                  placeholder="🐾"
                  className="text-center text-lg"
                />
              </Field>
            </div>
          </div>

          <Field label="Vertical Display Name" hint="Shown in onboarding and directory">
            <Input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Veterinary & Animal Care"
              required
            />
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Category">
              <Select value={newCategory} onChange={(e) => setNewCategory(e.target.value)}>
                <option value="services">Services</option>
                <option value="healthcare">Healthcare</option>
                <option value="automotive">Automotive</option>
                <option value="hospitality">Hospitality</option>
                <option value="retail">Retail</option>
                <option value="wellness">Wellness</option>
              </Select>
            </Field>

            <Field label="Custom Customer Term" hint="e.g. Patient, Client, Guest">
              <Input
                value={newCustomerTerm}
                onChange={(e) => setNewCustomerTerm(e.target.value)}
                placeholder="Pet Owner"
              />
            </Field>
          </div>

          <Field label="Custom Appointment Term" hint="e.g. Booking, Visit, Table, Test Drive">
            <Input
              value={newApptTerm}
              onChange={(e) => setNewApptTerm(e.target.value)}
              placeholder="Checkup / Visit"
            />
          </Field>

          <Field label="Description">
            <Textarea
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              placeholder="Blueprint tailored for animal hospitals, pet grooming, and vet clinics."
              rows={2}
            />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
