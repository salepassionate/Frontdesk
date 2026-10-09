'use client';

import type { ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';
import { Spinner } from '@/components/ui/Feedback';

/** Portal page title + subtitle + "⟳ Refresh" (APP_SPEC F0). */
export function PortalHeader({ title, subtitle, onRefresh, action }: {
  title: string; subtitle: ReactNode; onRefresh?: () => void; action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold text-white">{title}</h1>
        <p className="mt-1 text-sm text-muted">{subtitle}</p>
      </div>
      <div className="flex gap-2">
        {action}
        {onRefresh && (
          <button onClick={onRefresh} className="inline-flex items-center gap-1.5 rounded-field border border-ink-600 bg-ink-800 px-3 py-2 text-sm text-gray-300 hover:text-white">
            <RefreshCw className="h-4 w-4" /> Refresh
          </button>
        )}
      </div>
    </div>
  );
}

export function PortalLoading({ title }: { title: string }) {
  return (
    <div>
      <h1 className="text-2xl font-bold text-white">{title}</h1>
      <div className="flex h-64 items-center justify-center"><Spinner /></div>
    </div>
  );
}
