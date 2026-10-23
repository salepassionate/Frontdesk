'use client';

import { useCallback, useEffect, useState } from 'react';
import { Bot, Check, Code2, Copy, Eye, Mic, Moon, Pencil, Phone, Plus, Sun, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { EmptyState, PageSkeleton } from '@/components/ui/Feedback';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { Modal } from '@/components/ui/Modal';
import { Tabs } from '@/components/ui/Tabs';
import { Toggle } from '@/components/ui/Toggle';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';
import { APP_NAME } from '@/constants';

type Widget = {
  id: string; agent_id: string | null; name: string; position: 'bottom-right' | 'bottom-left'; color: string; greeting: string;
  theme: 'dark' | 'light'; is_active: boolean; impressions: number; interactions: number; agent_name: string | null;
};
type Agent = { id: string; name: string; voice: string; personality: string; interruption_sensitivity: string; greeting: string; is_active: boolean; service_count: number };
type Draft = Omit<Widget, 'id' | 'impressions' | 'interactions' | 'agent_name'>;
type CodeTab = 'script' | 'react' | 'html';

export const COLOR_PRESETS: { name: string; hex: string }[] = [
  { name: 'Dark Red', hex: '#991b1b' }, { name: 'Purple', hex: '#7c3aed' }, { name: 'Blue', hex: '#2563eb' }, { name: 'Teal', hex: '#0d9488' },
  { name: 'Green', hex: '#16a34a' }, { name: 'Amber', hex: '#d97706' }, { name: 'Pink', hex: '#db2777' }, { name: 'Navy', hex: '#1e3a8a' }, { name: 'Grey', hex: '#4b5563' },
];
const positionLabel = (position: string) => (position === 'bottom-left' ? 'Bottom Left' : 'Bottom Right');

function embedCode(tab: CodeTab, origin: string, businessId: string, widget: Widget) {
  const attrs = `src="${origin}/api/widget-script" data-business-id="${businessId}" data-widget-id="${widget.id}" data-position="${widget.position}" data-color="${widget.color}"${widget.agent_id ? ` data-agent-id="${widget.agent_id}"` : ''}`;
  const tag = `<!-- ${APP_NAME} Voice Widget -->\n<script ${attrs}></script>`;
  if (tab === 'script') return tag;
  if (tab === 'html') return `<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <title>My Website</title>\n</head>\n<body>\n  <h1>Welcome to my website</h1>\n\n  ${tag.replace('\n', '\n  ')}\n</body>\n</html>`;
  return `import { useEffect } from 'react';

export function CallFlowWidget() {
  useEffect(() => {
    const script = document.createElement('script');
    script.src = '${origin}/api/widget-script';
    script.dataset.businessId = '${businessId}';
    script.dataset.widgetId = '${widget.id}';
    script.dataset.position = '${widget.position}';
    script.dataset.color = '${widget.color}';${widget.agent_id ? `\n    script.dataset.agentId = '${widget.agent_id}';` : ''}
    document.body.appendChild(script);
    return () => {
      script.remove();
      document.querySelectorAll('iframe[src*="/embed/widget"]').forEach(frame => frame.remove());
      delete (window as any).CallFlow;
      delete (window as any).__callFlowLoaded;
    };
  }, []);
  return null;
}`;
}

/** Mini mock of a page with the launcher in its corner. */
function MockSite({ color, position, theme, greeting, open = false }: { color: string; position: string; theme: string; greeting: string; open?: boolean }) {
  return (
    <div className="relative h-56 overflow-hidden rounded-xl border border-ink-700 bg-gradient-to-br from-gray-100 to-gray-200 p-4 text-gray-400">
      <div className="h-3 w-24 rounded bg-gray-300" /><div className="mt-2 h-2 w-40 rounded bg-gray-300" /><div className="mt-1 h-2 w-32 rounded bg-gray-300" />
      <div className="mt-6 text-center text-xs">Your website here</div>
      <div className={cn('absolute bottom-3 flex flex-col gap-2', position === 'bottom-left' ? 'left-3 items-start' : 'right-3 items-end')}>
        {open && (
          <div className={cn('w-44 rounded-lg p-2.5 text-[10px] shadow-lg', theme === 'light' ? 'bg-[#fff] text-gray-700' : 'bg-[#111216] text-gray-200')}>
            <div className="mb-1 flex items-center gap-1 font-semibold" style={{ color }}><Mic className="h-3 w-3" /> AI Receptionist</div>
            <p className="italic">{greeting || 'Hi! How can I help you today?'}</p>
          </div>
        )}
        <span className="flex h-10 w-10 items-center justify-center rounded-full text-white shadow-lg" style={{ backgroundColor: color }}><Phone className="h-4 w-4" /></span>
      </div>
    </div>
  );
}

/** Widget page (APP_SPEC C17). */
export function WidgetsView() {
  const toast = useToast();
  const [data, setData] = useState<{ widgets: Widget[]; agents: Agent[]; businessId: string } | null>(null);
  const [codeTab, setCodeTab] = useState<CodeTab>('script');
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft } | null>(null);
  const [previewing, setPreviewing] = useState<Widget | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setData(await api('/api/widgets')); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }, [toast]);
  useEffect(() => { void load(); }, [load]);

  async function save() {
    if (!editing) return;
    setBusy(true);
    try {
      if (editing.id) await api(`/api/widgets/${editing.id}`, { method: 'PUT', body: editing.draft });
      else await api('/api/widgets', { method: 'POST', body: editing.draft });
      toast.success(editing.id ? 'Widget updated' : 'Widget created');
      setEditing(null);
      await load();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  async function remove(widget: Widget) {
    try { await api(`/api/widgets/${widget.id}`, { method: 'DELETE' }); toast.success('Widget deleted'); await load(); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }

  function fromAgent(agent: Agent): Draft {
    return { name: `${agent.name} Widget`, agent_id: agent.id, position: 'bottom-right', color: '#991b1b', greeting: agent.greeting, theme: 'dark', is_active: true };
  }

  if (!data) return <PageSkeleton />;
  const origin = window.location.origin;
  const first = data.widgets[0];
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setEditing(current => current && { ...current, draft: { ...current.draft, [key]: value } });

  return (
    <div className="space-y-5">
      <Card className="pb-5">
        <CardHeader icon={Code2} title="Embedded Widgets" subtitle="Deploy your AI voice widget on any website"
          action={<Button size="sm" onClick={() => setEditing({ id: null, draft: { name: 'Main Widget', agent_id: null, position: 'bottom-right', color: '#991b1b', greeting: '', theme: 'dark', is_active: true } })}><Plus className="h-4 w-4" /> New Widget</Button>} />
        {data.widgets.length === 0 ? (
          <EmptyState icon={Code2} title="No widgets yet" description="Create a widget, then paste one script tag on your website so visitors can talk to your AI." />
        ) : (
          <ul className="mt-4 space-y-2 px-5">
            {data.widgets.map(widget => (
              <li key={widget.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-ink-700 bg-ink-850 p-3">
                <span className="h-3 w-3 rounded-full" style={{ backgroundColor: widget.color }} />
                <div className="min-w-[200px] flex-1">
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">{widget.name}
                    <span className={cn('rounded-full px-2 text-[10px]', widget.is_active ? 'bg-green-500/15 text-green-400' : 'bg-gray-500/15 text-gray-400')}>{widget.is_active ? 'Active' : 'Inactive'}</span>
                  </div>
                  <div className="text-xs text-muted">{positionLabel(widget.position)} · 🎙 {widget.agent_name ?? 'Default agent'} · {widget.interactions} interactions · {widget.impressions} impressions</div>
                </div>
                <button onClick={() => setPreviewing(widget)} aria-label={`Preview ${widget.name}`} className="rounded-lg p-2 text-gray-400 hover:bg-ink-700 hover:text-white"><Eye className="h-4 w-4" /></button>
                <button onClick={() => setEditing({ id: widget.id, draft: { name: widget.name, agent_id: widget.agent_id, position: widget.position, color: widget.color, greeting: widget.greeting, theme: widget.theme, is_active: widget.is_active } })}
                  aria-label={`Edit ${widget.name}`} className="rounded-lg p-2 text-gray-400 hover:bg-ink-700 hover:text-white"><Pencil className="h-4 w-4" /></button>
                <button onClick={() => void remove(widget)} aria-label={`Delete ${widget.name}`} className="rounded-lg p-2 text-crimson/80 hover:bg-crimson/10 hover:text-crimson-bright"><Trash2 className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        )}

        {first && (
          <div className="mx-5 mt-5 overflow-hidden rounded-xl border border-ink-700">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-700 bg-ink-850 p-2">
              <Tabs<CodeTab> value={codeTab} onChange={setCodeTab} tabs={[{ id: 'script', label: '<script>' }, { id: 'react', label: 'React / JSX' }, { id: 'html', label: 'Full HTML' }]} />
              <Button size="sm" variant="secondary" onClick={() => void navigator.clipboard.writeText(embedCode(codeTab, origin, data.businessId, first)).then(() => toast.success('Code copied'))}>
                <Copy className="h-3.5 w-3.5" /> Copy
              </Button>
            </div>
            <pre className="max-h-72 overflow-auto bg-[#0b0b0e] p-4 text-xs leading-relaxed text-gray-300"><code>{embedCode(codeTab, origin, data.businessId, first)}</code></pre>
            <p className="border-t border-ink-700 px-4 py-2 text-xs text-muted">Shown for “{first.name}”. Try it on the <a href={`/widget-demo?w=${first.id}`} target="_blank" rel="noreferrer" className="text-crimson-bright hover:underline">demo website</a>.</p>
          </div>
        )}
      </Card>

      <Card className="pb-5">
        <CardHeader icon={Bot} title="Widget Templates" subtitle="One click to create a pre-configured widget for each of your AI agents"
          action={<span className="text-xs text-muted">{data.agents.length} agent{data.agents.length === 1 ? '' : 's'} available</span>} />
        <div className="mt-4 grid gap-4 px-5 md:grid-cols-2 xl:grid-cols-3">
          {data.agents.map(agent => {
            const created = data.widgets.some(widget => widget.agent_id === agent.id);
            return (
              <div key={agent.id} className="rounded-xl border border-ink-700 bg-ink-850 p-4">
                <div className="flex items-center gap-2"><Bot className="h-4 w-4 text-crimson-bright" /><span className="truncate text-sm font-semibold text-white">{agent.name}</span></div>
                <div className="text-xs capitalize text-muted">{agent.voice} · {agent.personality}</div>
                <div className="mt-3"><MockSite color="#991b1b" position="bottom-right" theme="dark" greeting={agent.greeting} /></div>
                <div className="mt-2 text-xs text-muted"><span className="text-crimson-bright">●</span> Dark Red · Bottom-right · {agent.service_count} services</div>
                <div className="label-caps mt-3">Greeting</div>
                <p className="line-clamp-2 text-xs italic text-gray-400">{agent.greeting || '—'}</p>
                <div className="mt-2 flex flex-wrap gap-1.5 text-[10px]">
                  {agent.is_active && <span className="rounded-full bg-green-500/15 px-2 py-0.5 text-green-400">● Active agent</span>}
                  <span className="rounded-full bg-ink-700 px-2 py-0.5 capitalize text-gray-300">{agent.interruption_sensitivity} interruption</span>
                </div>
                <Button size="sm" className="mt-3 w-full" variant={created ? 'secondary' : 'primary'} disabled={created}
                  onClick={() => setEditing({ id: null, draft: fromAgent(agent) })}>
                  {created ? <><Check className="h-3.5 w-3.5" /> Widget already created</> : <><Plus className="h-3.5 w-3.5" /> Create Widget</>}
                </Button>
              </div>
            );
          })}
        </div>
      </Card>

      {previewing && (
        <Modal open onClose={() => setPreviewing(null)} title="Widget Preview" subtitle={`${previewing.name} · ${positionLabel(previewing.position)} · ${previewing.color}`}>
          <MockSite color={previewing.color} position={previewing.position} theme={previewing.theme} greeting={previewing.greeting} open />
          <p className="mt-3 text-sm italic text-gray-400">“{previewing.greeting || 'Hi! How can I help you today?'}”</p>
          <a href={`/widget-demo?w=${previewing.id}`} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm text-crimson-bright hover:underline">Open the live demo website →</a>
        </Modal>
      )}

      {editing && (
        <Modal open onClose={() => setEditing(null)} size="lg" title={editing.id ? 'Edit Widget' : 'Create Widget'}
          footer={<><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button loading={busy} onClick={() => void save()}>{editing.id ? 'Save Changes' : 'Create Widget'}</Button></>}>
          <div className="space-y-4">
            <div>
              <div className="label-caps mb-1">Live Preview</div>
              <p className="mb-2 text-xs text-muted">Updates as you change colour and position</p>
              <MockSite color={editing.draft.color} position={editing.draft.position} theme={editing.draft.theme} greeting={editing.draft.greeting} open />
            </div>
            <Field label="Widget Name *"><Input value={editing.draft.name} onChange={event => set('name', event.target.value)} maxLength={80} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="AI Agent">
                <Select value={editing.draft.agent_id ?? ''} onChange={event => set('agent_id', event.target.value || null)}>
                  <option value="">Default (first active agent)</option>
                  {data.agents.map(agent => <option key={agent.id} value={agent.id}>{agent.name}</option>)}
                </Select>
              </Field>
              <Field label="Position">
                <Select value={editing.draft.position} onChange={event => set('position', event.target.value as Draft['position'])}>
                  <option value="bottom-right">Bottom Right</option>
                  <option value="bottom-left">Bottom Left</option>
                </Select>
              </Field>
            </div>
            <Field label="Primary Color">
              <div className="flex flex-wrap items-center gap-2">
                <input type="color" value={editing.draft.color} onChange={event => set('color', event.target.value)} aria-label="Pick colour" className="h-9 w-12 cursor-pointer rounded border border-ink-600 bg-transparent" />
                <Input value={editing.draft.color} onChange={event => set('color', event.target.value)} className="w-28 font-mono" aria-label="Colour hex" />
                {COLOR_PRESETS.map(preset => (
                  <button key={preset.hex} type="button" title={preset.name} aria-label={preset.name} onClick={() => set('color', preset.hex)}
                    className={cn('h-7 w-7 rounded-full ring-offset-2 ring-offset-ink-800', editing.draft.color === preset.hex && 'ring-2 ring-white')} style={{ backgroundColor: preset.hex }} />
                ))}
              </div>
            </Field>
            <Field label="Greeting Message"><Textarea rows={2} value={editing.draft.greeting} onChange={event => set('greeting', event.target.value)} placeholder="Hi! How can I help you today?" /></Field>
            <div>
              <div className="mb-1.5 text-xs font-medium text-gray-300">Widget Theme</div>
              <div className="flex gap-2">
                {([['dark', Moon, 'Dark'], ['light', Sun, 'Light']] as const).map(([id, Icon, label]) => (
                  <button key={id} type="button" onClick={() => set('theme', id)}
                    className={cn('inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-sm', editing.draft.theme === id ? 'border-crimson bg-crimson/15 text-white' : 'border-ink-700 text-gray-400')}>
                    <Icon className="h-4 w-4" /> {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-ink-700 bg-ink-850 px-4 py-3">
              <span className="text-sm text-white">Widget is active</span>
              <Toggle checked={editing.draft.is_active} onChange={value => set('is_active', value)} label="Widget is active" />
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

