'use client';

import { useState, type ReactNode } from 'react';
import { Check, RefreshCw, Sparkles, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ApiError, api } from '@/lib/api';
import { cn } from '@/lib/utils';

// The sparkle button of the AI assistant (POST /api/ai/assist). It never saves anything: it shows
// the suggestion, and only "Use this" hands it to the page through onAccept.

export type AssistTask = 'product_description' | 'product_fields' | 'improve_text' | 'translate_text';
export type AssistResult = {
  /** improve_text, translate_text */
  text?: string;
  /** product_description */
  description?: string; features?: string[];
  /** product_fields */
  fields?: { key: string; label: string; value: string }[];
};

function plainError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 429) return error.message || 'You used all your AI suggestions for today. Try again tomorrow.';
    if (error.status === 503) return error.message || 'The AI assistant is not set up yet. Add a Google AI key in AI Agents.';
    if (error.status === 401) return 'Please sign in again.';
    if (error.status === 403) return "Your role can't use the AI assistant. Ask the shop owner.";
    return error.message;
  }
  return error instanceof Error ? error.message : 'The AI could not help right now. Try again.';
}

/**
 * `getInputs` is read on every click (and on "Try again"), so it always sees the form's current values.
 * Return a string to refuse with that message (e.g. "Write a title first"), or the request fields.
 */
export function AiAssist({ task, getInputs, onAccept, label, acceptLabel = 'Use this', disabled, className, children, preview }: {
  task: AssistTask;
  getInputs: () => Record<string, unknown> | string;
  onAccept: (result: AssistResult) => void;
  label: string;
  acceptLabel?: string;
  disabled?: boolean;
  className?: string;
  /** Extra line under the suggestion, e.g. a reminder to check it. */
  children?: ReactNode;
  /** Custom preview of the suggestion; the default shows the text, description or fields. */
  preview?: (result: AssistResult) => ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<AssistResult | null>(null);
  const [error, setError] = useState('');

  async function run() {
    const inputs = getInputs();
    if (typeof inputs === 'string') { setError(inputs); setResult(null); return; }
    setBusy(true); setError('');
    try {
      const answer = await api<AssistResult>('/api/ai/assist', { method: 'POST', body: { task, ...inputs } });
      const empty = !answer.text && !answer.description && !answer.fields?.length;
      if (empty) setError(task === 'product_fields' ? 'The AI could not tell any of the details from this photo. Fill them in yourself.' : 'The AI had nothing to suggest.');
      setResult(empty ? null : answer);
    } catch (issue) { setError(plainError(issue)); setResult(null); }
    finally { setBusy(false); }
  }

  const close = () => { setResult(null); setError(''); };
  function accept() {
    if (!result) return;
    onAccept(result);
    close();
  }

  return (
    <div className={cn('space-y-2', className)}>
      <Button type="button" size="sm" variant="blue" loading={busy} disabled={disabled} onClick={() => void run()}>
        {!busy && <Sparkles className="h-3.5 w-3.5" />} {label}
      </Button>
      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-field border border-crimson/40 bg-crimson/10 px-3 py-2 text-xs text-crimson-bright">
          <span className="min-w-0 flex-1">{error}</span>
          <button type="button" onClick={close} aria-label="Dismiss" className="shrink-0 text-crimson-bright/80 hover:text-white"><X className="h-3.5 w-3.5" /></button>
        </div>
      )}
      {result && (
        <div className="space-y-3 rounded-xl border border-blue-500/30 bg-blue-500/5 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-blue-400"><Sparkles className="h-3 w-3" /> AI suggestion</div>
          <div className="max-h-64 overflow-y-auto whitespace-pre-wrap break-words text-sm text-gray-200">
            {preview ? preview(result) : <DefaultPreview result={result} />}
          </div>
          {children}
          <p className="text-xs text-muted">Check it before you use it. Nothing is saved until you save the form.</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" onClick={accept}><Check className="h-3.5 w-3.5" /> {acceptLabel}</Button>
            <Button type="button" size="sm" variant="secondary" loading={busy} onClick={() => void run()}>{!busy && <RefreshCw className="h-3.5 w-3.5" />} Try again</Button>
            <Button type="button" size="sm" variant="ghost" onClick={close}>Dismiss</Button>
          </div>
        </div>
      )}
    </div>
  );
}

function DefaultPreview({ result }: { result: AssistResult }) {
  if (result.fields?.length) {
    return (
      <ul className="space-y-1">
        {result.fields.map(field => <li key={field.key}><span className="text-gray-400">{field.label}:</span> {field.value}</li>)}
      </ul>
    );
  }
  return (
    <>
      {result.description ?? result.text}
      {!!result.features?.length && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {result.features.map(feature => <span key={feature} className="rounded-full border border-ink-700 px-2.5 py-0.5 text-xs text-gray-300">{feature}</span>)}
        </div>
      )}
    </>
  );
}
