'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowDown, ArrowUp, LayoutGrid, Lock, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { Select } from '@/components/ui/Field';
import { PageSkeleton } from '@/components/ui/Feedback';
import { Toggle } from '@/components/ui/Toggle';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';
import { MENU_PAGES, SECTIONS, type SectionKey } from '../nav';
import { useDashboard } from '../DashboardContext';

// Settings > Menu (db/menu.sql): which dashboard pages show, in which section and order. Hiding a page only
// removes it from the menu; links and alerts still open it. "Reset to default" returns to the industry's menu.

type Page = { key: string; visible: boolean; locked: boolean; section: SectionKey; sort_order: number };
type Loaded = { custom: boolean; pages: Page[] };

export function MenuTab() {
  const toast = useToast();
  const router = useRouter();
  const { terms } = useDashboard();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [pages, setPages] = useState<Page[]>([]);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);

  function accept(data: Loaded) {
    setLoaded(data);
    setPages([...data.pages].sort((a, b) => a.sort_order - b.sort_order));
    setDirty(false);
  }
  useEffect(() => {
    api<Loaded>('/api/settings/menu').then(accept).catch(issue => toast.error(errorMessage(issue)));
  }, [toast]);

  if (!loaded) return <PageSkeleton />;

  const labelOf = (key: string) => MENU_PAGES.find(page => page.key === key)?.item.label(terms) ?? key;
  const patch = (key: string, change: Partial<Page>) => { setPages(pages.map(page => (page.key === key ? { ...page, ...change } : page))); setDirty(true); };
  /** Swap with the neighbour in the same section. */
  function move(key: string, by: number) {
    const inSection = pages.filter(page => page.section === pages.find(item => item.key === key)?.section);
    const at = inSection.findIndex(page => page.key === key);
    const other = inSection[at + by];
    if (!other) return;
    const order = new Map(pages.map(page => [page.key, page.sort_order]));
    order.set(key, other.sort_order === inSection[at].sort_order ? other.sort_order + by : other.sort_order);
    order.set(other.key, inSection[at].sort_order);
    setPages(pages.map(page => ({ ...page, sort_order: order.get(page.key) ?? page.sort_order })).sort((a, b) => a.sort_order - b.sort_order));
    setDirty(true);
  }

  async function save() {
    setBusy(true);
    try {
      // Renumber each section 10, 20, 30… so the saved order is exact.
      const choices = SECTIONS.flatMap(section => pages.filter(page => page.section === section.key)
        .map((page, index) => ({ key: page.key, visible: page.visible, section: page.section, sort_order: (index + 1) * 10 })));
      accept(await api<Loaded>('/api/settings/menu', { method: 'PUT', body: { pages: choices } }));
      router.refresh();
      toast.success('Menu saved.');
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); }
  }
  async function reset() {
    setBusy(true);
    try {
      accept(await api<Loaded>('/api/settings/menu', { method: 'DELETE' }));
      router.refresh();
      toast.success('Menu reset to the default for your business type.');
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  return (
    <Card className="pb-5">
      <CardHeader icon={LayoutGrid} tint="blue" title="Dashboard menu"
        subtitle="Choose the pages you use, and where they sit. Hidden pages are not deleted: you can switch them back on any time."
        action={loaded.custom ? <Button variant="ghost" onClick={() => void reset()} disabled={busy}><RotateCcw className="h-4 w-4" /> Reset to default</Button> : undefined} />
      <div className="mt-4 space-y-5 px-5">
        {SECTIONS.map(section => {
          const inSection = pages.filter(page => page.section === section.key);
          return (
            <div key={section.key}>
              <div className="label-caps mb-2">{section.label}</div>
              {inSection.length === 0 ? <p className="rounded-lg border border-dashed border-ink-700 p-3 text-xs text-muted">No pages here. Move one in from another section.</p> : (
                <ul className="space-y-1.5">
                  {inSection.map((page, index) => (
                    <li key={page.key} className={cn('flex flex-wrap items-center gap-3 rounded-xl border border-ink-700 bg-ink-850 px-3 py-2', !page.visible && 'opacity-60')}>
                      <Toggle checked={page.visible} disabled={page.locked} label={`Show ${labelOf(page.key)}`} onChange={value => patch(page.key, { visible: value })} />
                      <span className="min-w-0 flex-1 truncate text-sm text-white">{labelOf(page.key)}</span>
                      {page.locked && <span className="flex items-center gap-1 text-xs text-muted"><Lock className="h-3 w-3" /> Always shown</span>}
                      <Select value={page.section} aria-label={`Section of ${labelOf(page.key)}`} className="w-36"
                        onChange={event => patch(page.key, { section: event.target.value as SectionKey })}>
                        {SECTIONS.map(option => <option key={option.key} value={option.key}>{option.label}</option>)}
                      </Select>
                      <Button variant="ghost" onClick={() => move(page.key, -1)} disabled={index === 0} aria-label="Move up"><ArrowUp className="h-4 w-4" /></Button>
                      <Button variant="ghost" onClick={() => move(page.key, 1)} disabled={index === inSection.length - 1} aria-label="Move down"><ArrowDown className="h-4 w-4" /></Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
        <div className="flex justify-end">
          <Button onClick={() => void save()} disabled={!dirty || busy}>{busy ? 'Saving…' : 'Save menu'}</Button>
        </div>
      </div>
    </Card>
  );
}
