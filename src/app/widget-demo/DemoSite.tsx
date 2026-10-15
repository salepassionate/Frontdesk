'use client';

import { useEffect } from 'react';
import { APP_NAME } from '@/constants';

declare global {
  interface Window { CallFlow?: { open: (tab?: 'call' | 'book') => void } }
}

/** Plain light page + the embed script, added the same way the React snippet does. */
export function DemoSite({ widgetId }: { widgetId: string | null }) {
  useEffect(() => {
    if (!widgetId) return;
    const script = document.createElement('script');
    script.src = '/api/widget-script';
    script.dataset.widgetId = widgetId;
    document.body.appendChild(script);
  }, [widgetId]);

  return (
    <div className="min-h-screen bg-white text-gray-800">
      <style>{'html,body{background:#fff!important}'}</style>
      <header className="border-b border-gray-200 px-6 py-4"><span className="font-serif text-xl font-bold text-gray-900">Sample Business Website</span></header>
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="font-serif text-4xl font-bold text-gray-900">This is someone else&apos;s website</h1>
        <p className="mt-4 text-gray-600">
          It loads the {APP_NAME} widget with one script tag. Look for the round button in the corner — open it to talk to the
          AI receptionist or book an appointment.
        </p>
        {widgetId ? (
          <button onClick={() => window.CallFlow?.open('book')} className="mt-8 rounded-lg bg-gray-900 px-5 py-3 text-sm font-semibold text-white">
            Book with the widget (window.CallFlow.open)
          </button>
        ) : (
          <p className="mt-8 rounded-lg bg-amber-50 p-4 text-sm text-amber-800">Open this page from Dashboard › Widget so it knows which widget to load.</p>
        )}
      </main>
    </div>
  );
}
