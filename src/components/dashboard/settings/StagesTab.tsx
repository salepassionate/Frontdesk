'use client';

import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronRight, Plus, RotateCcw, Trash2, Workflow } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Field, Input, Select } from '@/components/ui/Field';
import { PageSkeleton } from '@/components/ui/Feedback';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { stageTone } from '@/lib/journey';
import { cn } from '@/lib/utils';

// Settings > Customer stages (db/configurable.sql): the steps a customer goes through. Saved as the business's
// own set; "Reset to default" goes back to the industry's standard steps.

type Kind = 'open' | 'won' | 'lost';
type Row = { uid: number; key?: string; label: string; label_am: string; kind: Kind; on_events: string[]; customers: number };
type Loaded = {
  stages: { key: string; label: string; label_am: string; kind: Kind; sort_order: number; on_events: string[]; customers: number }[];
  custom: boolean; events: { event: string; label: string }[];
};

const KINDS: { id: Kind; label: string }[] = [{ id: 'open', label: 'Normal' }, { id: 'won', label: 'Won — a sale' }, { id: 'lost', label: 'Lost' }];
let nextUid = 1;
const toRows = (loaded: Loaded): Row[] => loaded.stages.map(stage => ({ uid: nextUid++, key: stage.key, label: stage.label, label_am: stage.label_am, kind: stage.kind, on_events: stage.on_events, customers: stage.customers }));

export function StagesTab() {
  const toast = useToast();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<Row | null>(null);
  const [resetting, setResetting] = useState(false);

  function accept(data: Loaded) { setLoaded(data); setRows(toRows(data)); setDirty(false); }
  useEffect(() => {
    api<Loaded>('/api/settings/stages').then(accept).catch(issue => toast.error(errorMessage(issue)));
  }, [toast]);

  if (!loaded) return <PageSkeleton />;

  const edit = (next: Row[]) => { setRows(next); setDirty(true); };
  const patch = (uid: number, change: Partial<Row>) => edit(rows.map(row => (row.uid === uid ? { ...row, ...change } : row)));
  function move(index: number, by: number) {
    const next = [...rows];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    edit(next);
  }
  // An event can move a customer into only one stage: ticking it here clears it elsewhere.
  function toggleEvent(uid: number, event: string, on: boolean) {
    edit(rows.map(row => {
      if (row.uid === uid) return { ...row, on_events: on ? [...row.on_events, event] : row.on_events.filter(item => item !== event) };
      return on ? { ...row, on_events: row.on_events.filter(item => item !== event) } : row;
    }));
  }
  function remove(row: Row) {
    setRemoving(null);
    edit(rows.filter(item => item.uid !== row.uid));
  }

  const problem = rows.length < 2 ? 'Keep at least 2 steps.' : rows.length > 12 ? 'Use at most 12 steps.'
    : rows.some(row => !row.label.trim()) ? 'Every step needs a name.'
      : rows.filter(row => row.kind === 'lost').length > 1 ? 'Only one step can be Lost.'
        : rows[0].kind !== 'open' ? 'The first step, where new customers start, must be a Normal step.' : '';

  async function save() {
    setBusy(true);
    try {
      accept(await api<Loaded>('/api/settings/stages', {
        method: 'PUT',
        body: { stages: rows.map(({ key, label, label_am, kind, on_events }) => ({ key, label, label_am, kind, on_events })) },
      }));
      toast.success('Customer stages saved');
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  async function reset() {
    setBusy(true);
    try {
      accept(await api<Loaded>('/api/settings/stages', { method: 'DELETE' }));
      setResetting(false);
      toast.success('Back to the default steps');
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  const preview = rows.map((row, index) => ({ key: String(row.uid), label: row.label || `Step ${index + 1}`, label_am: row.label_am, kind: row.kind, sort_order: index }));

  return (
    <div className="space-y-4">
      <Card className="pb-5">
        <CardHeader icon={Workflow} tint="purple" title="Customer stages"
          subtitle="The steps a customer goes through, from first message to sale. The AI and your team move customers along automatically; you can rename, reorder, add or remove steps."
          action={loaded.custom ? <Button variant="ghost" onClick={() => setResetting(true)} disabled={busy}><RotateCcw className="h-4 w-4" /> Reset to default</Button> : undefined} />
        <div className="flex flex-wrap items-center gap-1 px-5 pt-4" aria-label="Preview">
          {preview.map((stage, index) => (
            <span key={stage.key} className="flex items-center gap-1">
              {index > 0 && <ChevronRight className="h-3.5 w-3.5 text-gray-600" />}
              <span className={cn('rounded-full border border-ink-600 bg-ink-850 px-2.5 py-1 text-xs font-semibold', stageTone(preview, stage.key))}>{stage.label}</span>
            </span>
          ))}
        </div>
        {!loaded.custom && <p className="px-5 pt-3 text-xs text-muted">You are using the standard steps for your kind of business. Change anything below and save to make them your own.</p>}
      </Card>

      {rows.map((row, index) => (
        <Card key={row.uid} className="p-5">
          <div className="flex items-start gap-3">
            <div className="flex flex-col gap-1">
              <Button variant="ghost" onClick={() => move(index, -1)} disabled={index === 0} aria-label="Move up"><ArrowUp className="h-4 w-4" /></Button>
              <Button variant="ghost" onClick={() => move(index, 1)} disabled={index === rows.length - 1} aria-label="Move down"><ArrowDown className="h-4 w-4" /></Button>
            </div>
            <div className="min-w-0 flex-1 space-y-3">
              <div className="text-xs text-muted">
                Step {index + 1}{index === 0 && ' · where new customers start'}{row.customers > 0 && ` · ${row.customers} customer${row.customers === 1 ? '' : 's'} here`}
              </div>
              <div className="grid gap-3 md:grid-cols-3">
                <Field label="Name"><Input value={row.label} maxLength={40} onChange={event => patch(row.uid, { label: event.target.value })} /></Field>
                <Field label="Name in Amharic (optional)"><Input value={row.label_am} maxLength={40} onChange={event => patch(row.uid, { label_am: event.target.value })} /></Field>
                <Field label="Type">
                  <Select value={row.kind} onChange={event => patch(row.uid, { kind: event.target.value as Kind })}>
                    {KINDS.map(kind => <option key={kind.id} value={kind.id}>{kind.label}</option>)}
                  </Select>
                </Field>
              </div>
              <fieldset>
                <legend className="mb-1.5 text-xs font-medium text-gray-300">A customer moves here when…</legend>
                <div className="grid gap-x-4 gap-y-1.5 sm:grid-cols-2">
                  {loaded.events.map(item => (
                    <label key={item.event} className="flex items-center gap-2 text-sm text-gray-300">
                      <input type="checkbox" checked={row.on_events.includes(item.event)} onChange={event => toggleEvent(row.uid, item.event, event.target.checked)} />
                      {item.label}
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>
            <Button variant="ghost" onClick={() => (row.customers > 0 ? setRemoving(row) : remove(row))} disabled={rows.length <= 2} aria-label={`Remove ${row.label || 'step'}`}>
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </Card>
      ))}

      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" onClick={() => edit([...rows, { uid: nextUid++, label: '', label_am: '', kind: 'open', on_events: [], customers: 0 }])} disabled={rows.length >= 12}>
          <Plus className="h-4 w-4" /> Add step
        </Button>
        <Button onClick={() => void save()} loading={busy} disabled={!dirty || Boolean(problem)}>Save stages</Button>
        {problem && <span className="text-xs text-amber-300">{problem}</span>}
        {!problem && dirty && <span className="text-xs text-muted">Customers in a removed step move to the first step.</span>}
      </div>

      <Modal open={Boolean(removing)} onClose={() => setRemoving(null)} size="sm" title="Remove this step?"
        subtitle={removing ? `${removing.customers} customer${removing.customers === 1 ? ' is' : 's are'} in "${removing.label}".` : ''}
        footer={<><Button variant="ghost" onClick={() => setRemoving(null)}>Cancel</Button><Button variant="danger" onClick={() => removing && remove(removing)}>Remove</Button></>}>
        <p className="text-sm text-gray-400">When you save, they move to the first step ({rows[0]?.label || 'first'}). Nothing is deleted.</p>
      </Modal>
      <Modal open={resetting} onClose={() => setResetting(false)} size="sm" title="Reset to the default steps?"
        footer={<><Button variant="ghost" onClick={() => setResetting(false)}>Cancel</Button><Button variant="danger" onClick={() => void reset()} loading={busy}>Reset</Button></>}>
        <p className="text-sm text-gray-400">Your own steps are removed and the standard steps for your kind of business are used. Customers in a step that no longer exists move to the first step.</p>
      </Modal>
    </div>
  );
}
