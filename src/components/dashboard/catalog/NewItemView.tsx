'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Lightbulb, Package } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { useToast } from '@/components/ui/Toast';
import { useDashboard } from '@/components/dashboard/DashboardContext';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { ItemForm } from './ItemForm';
import { emptyDraft, presetFor } from './types';

/** Create Item page (APP_SPEC C4): "← Catalog / New Item", form + sticky Tips. */
export function NewItemView() {
  const router = useRouter();
  const toast = useToast();
  const { business } = useDashboard();
  const industry = business?.industry_id ?? 'other';
  const [draft, setDraft] = useState(() => emptyDraft(industry));
  const [busy, setBusy] = useState(false);
  const labels = presetFor(industry).itemTypes;
  const label = (type: string) => labels.find(option => option.value === type)?.label;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const { id } = await api<{ id: string }>('/api/catalog', { method: 'POST', body: draft });
      toast.success('Item created');
      router.push(`/dashboard/catalog/${id}`);
    } catch (issue) { toast.error(errorMessage(issue)); setBusy(false); }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-sm">
        <Link href="/dashboard/catalog" className="inline-flex items-center gap-1 text-crimson-bright hover:underline"><ArrowLeft className="h-4 w-4" /> Catalog</Link>
        <span className="text-gray-600">/</span><span className="text-gray-300">New Item</span>
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <Card className="pb-6">
          <CardHeader icon={Package} title="Create Catalog Item" subtitle="Your AI agent and storefront use these details" />
          <form onSubmit={submit} className="space-y-6 px-5 pt-5">
            <ItemForm value={draft} onChange={setDraft} />
            <div className="flex justify-end gap-3 border-t border-ink-700 pt-5">
              <Button type="button" variant="ghost" onClick={() => router.push('/dashboard/catalog')}>Cancel</Button>
              <Button type="submit" loading={busy}>Create Item</Button>
            </div>
          </form>
        </Card>
        <Card className="h-fit p-5 lg:sticky lg:top-24">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-white"><Lightbulb className="h-4 w-4 text-amber-400" /> Tips</div>
          <ul className="space-y-3 text-xs leading-relaxed text-gray-400">
            {label('listing') && <li>Use <b className="text-gray-200">{label('listing')}</b> for physical properties, rooms, or units for sale or rent.</li>}
            {label('service') && <li>Use <b className="text-gray-200">{label('service')}</b> for time-based or skill-based offerings billed by session or job.</li>}
            {label('product') && <li>Use <b className="text-gray-200">{label('product')}</b> for physical or digital goods sold individually.</li>}
            <li>The <b className="text-gray-200">Additional Details</b> section auto-fills fields relevant to your industry — customize as needed.</li>
            <li>Toggle <b className="text-gray-200">Active</b> to control whether your AI agent mentions this item during calls.</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
