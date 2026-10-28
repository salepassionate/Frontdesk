'use client';

import { useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, Download, FileSpreadsheet, Upload, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { EXAMPLE_ROWS, IMPORT_COLUMNS, parseCsv, rowsFromSheet, type ImportRow } from '@/lib/catalog-import';
import { errorMessage } from '@/lib/errors';
import { useAttributeSets } from './attributes';
import { cn } from '@/lib/utils';

async function downloadTemplate(extraKeys: string[]) {
  const { default: writeXlsxFile } = await import('write-excel-file/browser');
  const headers = [...IMPORT_COLUMNS.map(column => column.key), ...extraKeys];
  const body = EXAMPLE_ROWS.map(row => {
    const cells = [...row];
    while (cells.length < headers.length) cells.push('');
    return cells.map(value => ({ value }));
  });
  await writeXlsxFile([
    headers.map(value => ({ value, fontWeight: 'bold' as const })),
    ...body,
  ]).toFile('catalog_import_template.xlsx');
}

async function readFile(file: File): Promise<unknown[][]> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.csv')) return parseCsv(await file.text());
  if (name.endsWith('.xls')) throw new Error('Old .xls files are not supported — save it as .xlsx or .csv and try again.');
  if (!name.endsWith('.xlsx')) throw new Error('Upload an .xlsx or .csv file.');
  const { readSheet } = await import('read-excel-file/browser');
  return readSheet(file) as Promise<unknown[][]>;
}

/** "Import Catalog from Excel" (APP_SPEC C3): template, upload, preview, import. */
export function ImportModal({ onClose, onImported }: { onClose: () => void; onImported: () => void }) {
  const toast = useToast();
  const { shown: attributes } = useAttributeSets();
  const extraKeys = attributes.map(attribute => attribute.key);
  const input = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<ImportRow[] | null>(null);
  const [example, setExample] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const ready = rows?.filter(row => !row.issues.length) ?? [];

  async function load(file: File | undefined) {
    if (!file) return;
    try {
      const parsed = rowsFromSheet(await readFile(file), extraKeys);
      if (!parsed.length) throw new Error('No item rows found. Row 1 must be the column headers.');
      setRows(parsed);
    } catch (issue) { toast.error(errorMessage(issue)); }
  }

  async function submit() {
    setBusy(true);
    try {
      const { imported } = await api<{ imported: number }>('/api/catalog/import', { method: 'POST', body: { rows: ready.map(row => row.values) } });
      toast.success(`${imported} item${imported === 1 ? '' : 's'} imported`);
      onImported();
      onClose();
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  if (example) return <ExampleModal onClose={() => setExample(false)} extraKeys={extraKeys} />;

  return (
    <Modal open onClose={onClose} size="xl" title="Import Catalog from Excel"
      footer={rows ? (
        <>
          <Button variant="ghost" onClick={() => setRows(null)}><ArrowLeft className="h-4 w-4" /> Back</Button>
          <Button onClick={() => void submit()} loading={busy} disabled={!ready.length}>Import {ready.length} Item(s)</Button>
        </>
      ) : undefined}>
      {rows ? (
        <div className="space-y-4">
          <div className={cn('flex items-center gap-2 rounded-xl px-4 py-3 text-sm', ready.length ? 'bg-green-500/10 text-green-400' : 'bg-crimson/10 text-crimson-bright')}>
            <CheckCircle2 className="h-4 w-4" /> {ready.length} rows ready to import
            {rows.length > ready.length && <span className="text-orange-400">· {rows.length - ready.length} with issues will be skipped</span>}
          </div>
          <div className="max-h-[50vh] overflow-auto rounded-xl border border-ink-700">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-ink-850 text-gray-400">
                <tr>{['Title', 'Category', 'Type', 'Price', 'Status', 'Issues'].map(head => <th key={head} className="px-3 py-2 font-semibold">{head}</th>)}</tr>
              </thead>
              <tbody>
                {rows.map((row, index) => (
                  <tr key={index} className="border-t border-ink-700 text-gray-300">
                    <td className="px-3 py-2 text-white">{row.values.title || '—'}</td>
                    <td className="px-3 py-2">{row.values.category || '—'}</td>
                    <td className="px-3 py-2">{row.values.item_type || 'service'}</td>
                    <td className="px-3 py-2">{row.values.price || '0'}</td>
                    <td className="px-3 py-2">{row.values.status || 'active'}</td>
                    <td className="px-3 py-2">{row.issues.length ? <span className="text-orange-400">{row.issues.join('; ')}</span> : <CheckCircle2 className="h-4 w-4 text-green-400" />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink-700 bg-ink-850 p-4">
            <div>
              <div className="text-sm font-semibold text-white">Step 1 — Download the template &amp; fill it in</div>
              <div className="text-xs text-muted">
                Each row = one catalog item. Use semicolons to separate features. Not sure about the format?{' '}
                <button onClick={() => setExample(true)} className="text-crimson-bright hover:underline">View example</button>
              </div>
            </div>
            <Button size="sm" variant="secondary" onClick={() => void downloadTemplate(extraKeys).catch(issue => toast.error(errorMessage(issue)))}>
              <Download className="h-4 w-4" /> Template
            </Button>
          </div>

          <div className="grid gap-1.5 sm:grid-cols-2">
            {IMPORT_COLUMNS.map(column => (
              <div key={column.key} className="flex items-center gap-2 text-xs">
                <code className="rounded bg-ink-750 px-1.5 py-0.5 text-gray-200">{column.key}</code>
                {column.required && <span className="rounded bg-crimson/20 px-1 text-[9px] font-bold text-crimson-bright">REQ</span>}
                <span className="text-muted">{column.hint}</span>
              </div>
            ))}
          </div>

          <button type="button" onClick={() => input.current?.click()}
            onDragOver={event => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)}
            onDrop={event => { event.preventDefault(); setDragging(false); void load(event.dataTransfer.files[0]); }}
            className={cn('flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed px-6 py-10 text-center transition',
              dragging ? 'border-crimson bg-crimson/5' : 'border-ink-600 hover:border-crimson/60')}>
            <Upload className="h-7 w-7 text-crimson-bright" />
            <span className="text-sm font-semibold text-white">Step 2 — Upload your filled file</span>
            <span className="text-xs text-muted">Drag &amp; drop or click · .xlsx or .csv</span>
          </button>
          <input ref={input} type="file" accept=".xlsx,.csv" hidden onChange={event => { void load(event.target.files?.[0]); event.target.value = ''; }} />
        </div>
      )}
    </Modal>
  );
}

/** "Example Excel Format" — light sheet preview + allowed values. */
function ExampleModal({ onClose, extraKeys }: { onClose: () => void; extraKeys: string[] }) {
  const allowed: [string, string][] = [
    ['item_type', 'service · product · listing'],
    ['price_type', 'fixed · starting_at · range · call_for_price'],
    ['status', 'active · inactive · sold · completed'],
    ['storefront_enabled', 'true · false'],
    ['features', 'Free delivery; Gift wrap; 1-year warranty'],
    ['price', '99 · 149.99 · 0'],
  ];
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label="Example Excel Format" className="relative max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-2xl bg-[#fff] p-6 text-gray-800 shadow-2xl">
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-gray-900"><FileSpreadsheet className="h-5 w-5 text-green-600" /> Example Excel Format</h2>
            <p className="text-sm text-gray-500">Row 1 = column headers (bold) · Rows 2+ = your data</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100"><X className="h-5 w-5" /></button>
        </div>
        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <table className="w-full text-left text-xs">
            <thead className="bg-gray-100">
              <tr>{IMPORT_COLUMNS.map(column => (
                <th key={column.key} className={cn('whitespace-nowrap px-3 py-2 font-bold', column.required ? 'text-red-700' : column.enum ? 'text-indigo-700' : 'text-gray-800')}>{column.key}</th>
              ))}</tr>
            </thead>
            <tbody>
              {EXAMPLE_ROWS.map((row, index) => (
                <tr key={index} className="border-t border-gray-200">{row.map((cell, at) => <td key={at} className="whitespace-nowrap px-3 py-2">{cell || <span className="text-gray-300">—</span>}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-3 flex flex-wrap gap-4 text-xs text-gray-500">
          <span><span className="font-bold text-red-700">■</span> required</span>
          <span><span className="font-bold text-indigo-700">■</span> enum</span>
          <span><span className="font-bold text-gray-800">■</span> free text / optional</span>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {allowed.map(([key, values]) => (
            <div key={key} className="rounded-lg border border-gray-200 bg-gray-50 p-3">
              <code className="text-xs font-bold text-gray-900">{key}</code>
              <div className="mt-1 text-xs text-gray-600">{values}</div>
            </div>
          ))}
        </div>
        <div className="mt-5 flex justify-end gap-3">
          <button onClick={() => void downloadTemplate(extraKeys)} className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium hover:bg-gray-50"><Download className="h-4 w-4" /> Download Template</button>
          <button onClick={onClose} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500">Got it — Close</button>
        </div>
      </div>
    </div>
  );
}
