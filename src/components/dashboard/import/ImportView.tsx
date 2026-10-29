'use client';

import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Globe, Loader2, RotateCcw, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader } from '@/components/ui/Card';
import { PageSkeleton } from '@/components/ui/Feedback';
import { Field, Input, Textarea } from '@/components/ui/Field';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { errorMessage } from '@/lib/errors';
import type { Draft, DraftListing, DraftProduct } from '@/lib/site-import/analyze';

// Import from website: paste the business's own site, we read it and draft
// listings (with photos), services, FAQs and AI Skill details; the owner
// keeps, edits or drops each piece before anything is saved.

type Run = {
  id: string; url: string; status: 'crawling' | 'analyzing' | 'ready' | 'failed' | 'imported'; pages_read: number; message: string;
  draft: Draft | null; images: { id: string; src: string }[] | null; socials: Record<string, string> | null;
};
type Imported = { listings: number; products: number; variants: number; photos: number; services: number; faqs: number; skills: number };

const SKILL_TITLES: Record<string, string> = {
  re_payment_plans: 'Payment plans', re_location: 'Location & neighbourhood', re_availability: 'Availability & units left',
  re_bank_loans: 'Bank loans & mortgages', re_diaspora: 'Diaspora buyers', re_legal: 'Legal & documents',
  re_construction: 'Construction progress & handover', re_site_visit: 'Site visit instructions',
};

export function ImportView() {
  const toast = useToast();
  // Sign-up sends ?url=&error= when the import could not start there.
  const params = useSearchParams();
  const signupUrl = params.get('url') ?? '';
  const signupError = params.get('error') ?? '';
  const [run, setRun] = useState<Run | null | undefined>(undefined);
  const [configured, setConfigured] = useState(true);
  const [restart, setRestart] = useState(false);
  const [imported, setImported] = useState<Imported | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await api<{ run: Run | null; configured: boolean }>('/api/site-import');
      setRun(data.run); setConfigured(data.configured);
    } catch (issue) { toast.error(errorMessage(issue)); }
  }, [toast]);
  useEffect(() => { void load(); }, [load]);
  const busy = run?.status === 'crawling' || run?.status === 'analyzing';
  useEffect(() => {
    if (!busy) return;
    const timer = setInterval(() => void load(), 2000);
    return () => clearInterval(timer);
  }, [busy, load]);

  if (run === undefined) return <PageSkeleton />;

  if (imported) {
    return (
      <Card className="p-8 text-center">
        <CheckCircle2 className="mx-auto h-14 w-14 text-green-400" />
        <h2 className="mt-3 text-xl font-bold text-white">Imported from your website</h2>
        <p className="mt-1 text-sm text-gray-300">
          {[
            imported.listings > 0 && `${imported.listings} listings`,
            imported.products > 0 && `${imported.products} products (${imported.variants} sizes)`,
            `${imported.photos} photos`, `${imported.services} services`, `${imported.faqs} FAQs`, `${imported.skills} AI Skill details`,
          ].filter(Boolean).join(' · ')}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link href="/dashboard/catalog" className="rounded-field bg-primary-gradient px-4 py-2 text-sm font-semibold text-white">Review your Catalog</Link>
          <Link href="/dashboard/skills" className="rounded-field border border-ink-600 px-4 py-2 text-sm text-gray-200">AI Skills</Link>
          <Link href="/dashboard/faqs" className="rounded-field border border-ink-600 px-4 py-2 text-sm text-gray-200">Knowledge Base</Link>
        </div>
      </Card>
    );
  }

  if (!run || restart || run.status === 'failed' || run.status === 'imported') {
    return (
      <div className="space-y-5">
        {signupError && !run && <Card className="border-red-500/40 p-4 text-sm text-red-400">We couldn&apos;t start reading your website: {signupError}</Card>}
        {run?.status === 'failed' && !restart && <Card className="border-red-500/40 p-4 text-sm text-red-400">The last import of {run.url} failed: {run.message}</Card>}
        {run?.status === 'imported' && !restart && <Card className="p-4 text-sm text-gray-300">Your last import of {run.url} was saved. Run it again to pick up new listings.</Card>}
        <StartForm configured={configured} defaultUrl={run?.url ?? signupUrl} onStarted={async () => { setRestart(false); await load(); }} />
      </div>
    );
  }

  if (busy) {
    return (
      <Card className="p-8 text-center">
        <Loader2 className="mx-auto h-10 w-10 animate-spin text-brand-bright" />
        <h2 className="mt-3 text-lg font-semibold text-white">{run.status === 'crawling' ? 'Reading your website' : 'Organising what we found'}</h2>
        <p className="mt-1 text-sm text-gray-400">{run.message}</p>
        <p className="mt-4 text-xs text-muted">This usually takes one to two minutes. You can leave this page and come back.</p>
      </Card>
    );
  }

  return run.draft ? <Review run={run} draft={run.draft} onImported={setImported} onRestart={() => setRestart(true)} /> : null;
}

function StartForm({ configured, defaultUrl, onStarted }: { configured: boolean; defaultUrl: string; onStarted: () => Promise<void> }) {
  const toast = useToast();
  const [url, setUrl] = useState(defaultUrl);
  const [owner, setOwner] = useState(false);
  const [busy, setBusy] = useState(false);
  async function start(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try { await api('/api/site-import', { method: 'POST', body: { url, ownerConfirmed: owner } }); await onStarted(); }
    catch (issue) { toast.error(errorMessage(issue)); }
    finally { setBusy(false); }
  }
  return (
    <Card className="pb-6">
      <CardHeader icon={Globe} title="Import from your website" subtitle="We read your site and set up your listings, photos, FAQs and AI Skills — you review everything before it's saved" />
      <form onSubmit={start} className="space-y-4 px-5 pt-5">
        <Field label="Your website address">
          <Input value={url} onChange={event => setUrl(event.target.value)} placeholder="www.yourcompany.com" required />
        </Field>
        <label className="flex items-start gap-2 text-sm text-gray-300">
          <input type="checkbox" checked={owner} onChange={event => setOwner(event.target.checked)} className="mt-1" required />
          I own or manage this website and its content.
        </label>
        {!configured && <p className="text-sm text-amber-300">The server needs GOOGLE_API_KEY (a free Google AI Studio key) to import websites.</p>}
        <Button type="submit" loading={busy} disabled={!configured}><Globe className="h-4 w-4" /> Read my website</Button>
      </form>
    </Card>
  );
}

function Review({ run, draft, onImported, onRestart }: {
  run: Run; draft: Draft; onImported: (counts: Imported) => void; onRestart: () => void;
}) {
  const toast = useToast();
  const images = new Map((run.images ?? []).map(image => [image.id, image.src]));
  const [listings, setListings] = useState(draft.listings.map(listing => ({ keep: true, listing })));
  const [products, setProducts] = useState(draft.products.map(product => ({ keep: true, product })));
  const [business, setBusiness] = useState(draft.business);
  const [keepContact, setKeepContact] = useState(true);
  const [services, setServices] = useState(draft.services.map(service => ({ keep: true, service })));
  const [faqs, setFaqs] = useState(draft.faqs.map(faq => ({ keep: true, faq })));
  const [skills, setSkills] = useState(Object.entries(draft.skills ?? {}).filter(([, content]) => content?.trim()).map(([key, content]) => ({ keep: true, key, content })));
  const [about, setAbout] = useState({ keep: Boolean(draft.about?.trim()), content: draft.about ?? '' });
  const socials = Object.entries(run.socials ?? {});
  const [keepSocials, setKeepSocials] = useState(true);
  const [saving, setSaving] = useState(false);

  const setListing = (index: number, change: Partial<DraftListing>) =>
    setListings(rows => rows.map((row, at) => (at === index ? { ...row, listing: { ...row.listing, ...change } } : row)));
  const setProduct = (index: number, change: Partial<DraftProduct>) =>
    setProducts(rows => rows.map((row, at) => (at === index ? { ...row, product: { ...row.product, ...change } } : row)));

  async function save() {
    setSaving(true);
    try {
      const { imported } = await api<{ imported: Imported }>(`/api/site-import/${run.id}/apply`, {
        method: 'POST',
        body: {
          business: keepContact ? business : {},
          listings: listings.filter(row => row.keep).map(row => row.listing),
          products: products.filter(row => row.keep).map(row => row.product),
          services: services.filter(row => row.keep).map(row => row.service),
          faqs: faqs.filter(row => row.keep).map(row => row.faq),
          skills: Object.fromEntries(skills.filter(row => row.keep).map(row => [row.key, row.content])),
          about: about.keep ? about.content : '',
          socials: keepSocials,
        },
      });
      onImported(imported);
    } catch (issue) { toast.error(errorMessage(issue)); }
    finally { setSaving(false); }
  }

  const keptListings = listings.filter(row => row.keep).length;
  const keptProducts = products.filter(row => row.keep).length;
  return (
    <div className="space-y-5">
      <Card className="flex flex-wrap items-center gap-3 p-4">
        <Globe className="h-5 w-5 text-brand-bright" />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold text-white">We read {run.pages_read} pages of {run.url}</div>
          <div className="text-xs text-muted">Untick anything you don&apos;t want and fix anything that&apos;s wrong. Nothing is saved until you click Import.</div>
        </div>
        <Button variant="ghost" size="sm" onClick={onRestart}><RotateCcw className="h-4 w-4" /> Start over</Button>
      </Card>

      <Section title="Contact details" keep={keepContact} onKeep={setKeepContact}>
        <div className="grid gap-3 md:grid-cols-2">
          {(['phone', 'email', 'address', 'city'] as const).map(field => (
            <Field key={field} label={field[0].toUpperCase() + field.slice(1)}>
              <Input value={business[field]} onChange={event => setBusiness({ ...business, [field]: event.target.value })} />
            </Field>
          ))}
        </div>
        {business.hours && <p className="mt-2 text-xs text-muted">Opening hours on your site: “{business.hours}” — set them under Settings › Business Hours.</p>}
      </Section>

      <Card className="pb-3">
        <CardHeader icon={Globe} title={`Listings (${keptListings} of ${listings.length})`} subtitle="Each becomes a Catalog listing with its photos and captions" />
        {listings.length === 0 && <p className="px-5 pt-3 text-sm text-muted">No listings found on the pages we read.</p>}
        <div className="mt-3 space-y-3 px-5">
          {listings.map(({ keep, listing }, index) => (
            <div key={index} className={cn('rounded-xl border p-3', keep ? 'border-ink-600 bg-ink-850' : 'border-ink-700 opacity-50')}>
              <div className="flex items-start gap-3">
                <input type="checkbox" checked={keep} aria-label={`Import ${listing.title}`} className="mt-2.5"
                  onChange={event => setListings(rows => rows.map((row, at) => (at === index ? { ...row, keep: event.target.checked } : row)))} />
                <div className="min-w-0 flex-1 space-y-2">
                  <Input value={listing.title} onChange={event => setListing(index, { title: event.target.value })} aria-label="Listing title" />
                  <div className="text-xs text-gray-400">
                    {[listing.category, listing.price_text, listing.sub_city, listing.bedrooms && `${listing.bedrooms} bed`, listing.size_m2 && `${listing.size_m2} m²`, listing.floor && `floor ${listing.floor}`, listing.handover_date && `handover ${listing.handover_date}`].filter(Boolean).join(' · ')}
                  </div>
                  {listing.description && <p className="line-clamp-2 text-xs text-muted">{listing.description}</p>}
                  {listing.photos.length > 0 && (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {listing.photos.map((photo, photoIndex) => (
                        <div key={photo.image_id} className="flex gap-2 rounded-lg border border-ink-700 p-1.5">
                          {/* eslint-disable-next-line @next/next/no-img-element -- previews straight from the business's own site */}
                          <img src={images.get(photo.image_id)} alt="" className="h-14 w-20 shrink-0 rounded object-cover" />
                          <Textarea rows={2} value={photo.caption} aria-label="Photo caption" className="min-h-0 text-xs"
                            onChange={event => setListing(index, { photos: listing.photos.map((item, at) => (at === photoIndex ? { ...item, caption: event.target.value } : item)) })} />
                          <button type="button" aria-label="Drop photo" className="self-start p-1 text-gray-500 hover:text-white"
                            onClick={() => setListing(index, { photos: listing.photos.filter((_, at) => at !== photoIndex) })}><X className="h-3.5 w-3.5" /></button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </Card>

      {products.length > 0 && (
        <Card className="pb-3">
          <CardHeader icon={Globe} title={`Products (${keptProducts} of ${products.length})`} subtitle="Each becomes a Catalog product with its sizes, prices and photos" />
          <div className="mt-3 space-y-3 px-5">
            {products.map(({ keep, product }, index) => (
              <div key={index} className={cn('rounded-xl border p-3', keep ? 'border-ink-600 bg-ink-850' : 'border-ink-700 opacity-50')}>
                <div className="flex items-start gap-3">
                  <input type="checkbox" checked={keep} aria-label={`Import ${product.title}`} className="mt-2.5"
                    onChange={event => setProducts(rows => rows.map((row, at) => (at === index ? { ...row, keep: event.target.checked } : row)))} />
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,8rem)]">
                      <Input value={product.title} onChange={event => setProduct(index, { title: event.target.value })} aria-label="Product title" />
                      <Input value={product.brand} onChange={event => setProduct(index, { brand: event.target.value })} aria-label="Brand" placeholder="Brand" />
                    </div>
                    <div className="text-xs text-gray-400">
                      {[product.category, product.concentration, product.product_type, product.family,
                        product.notes || [product.top_notes, product.heart_notes, product.base_notes].filter(Boolean).join(' → '),
                        product.in_stock === false && 'Out of stock'].filter(Boolean).join(' · ')}
                    </div>
                    {product.inspired_by && (
                      <p className="text-xs text-amber-300">Inspired by {product.inspired_by} — check this before approving; never sell it as the original.</p>
                    )}
                    {product.description && <p className="line-clamp-2 text-xs text-muted">{product.description}</p>}
                    <div className="space-y-1.5">
                      {product.sizes.map((size, sizeIndex) => (
                        <div key={sizeIndex} className="flex items-center gap-2">
                          <Input value={size.label} aria-label="Size" placeholder="e.g. 50ml" className="w-28"
                            onChange={event => setProduct(index, { sizes: product.sizes.map((item, at) => (at === sizeIndex ? { ...item, label: event.target.value } : item)) })} />
                          <Input type="number" value={size.price || ''} aria-label="Price" placeholder="Price (ETB)" className="w-32"
                            onChange={event => setProduct(index, { sizes: product.sizes.map((item, at) => (at === sizeIndex ? { ...item, price: Number(event.target.value) || 0 } : item)) })} />
                          <button type="button" aria-label="Remove size" className="p-1 text-gray-500 hover:text-white"
                            onClick={() => setProduct(index, { sizes: product.sizes.filter((_, at) => at !== sizeIndex) })}><X className="h-3.5 w-3.5" /></button>
                        </div>
                      ))}
                      <button type="button" className="text-xs text-brand-bright hover:underline"
                        onClick={() => setProduct(index, { sizes: [...product.sizes, { label: '', price: 0 }] })}>+ Add size</button>
                    </div>
                    {product.photos.length > 0 && (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {product.photos.map((photo, photoIndex) => (
                          <div key={photo.image_id} className="flex gap-2 rounded-lg border border-ink-700 p-1.5">
                            {/* eslint-disable-next-line @next/next/no-img-element -- previews straight from the business's own site */}
                            <img src={images.get(photo.image_id)} alt="" className="h-14 w-20 shrink-0 rounded object-cover" />
                            <Textarea rows={2} value={photo.caption} aria-label="Photo caption" className="min-h-0 text-xs"
                              onChange={event => setProduct(index, { photos: product.photos.map((item, at) => (at === photoIndex ? { ...item, caption: event.target.value } : item)) })} />
                            <button type="button" aria-label="Drop photo" className="self-start p-1 text-gray-500 hover:text-white"
                              onClick={() => setProduct(index, { photos: product.photos.filter((_, at) => at !== photoIndex) })}><X className="h-3.5 w-3.5" /></button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {skills.length > 0 && (
        <Card className="pb-3">
          <CardHeader icon={Globe} title="AI Skill details" subtitle="Your AI will tell callers exactly this — check it carefully" />
          <div className="mt-3 space-y-3 px-5">
            {skills.map((row, index) => (
              <label key={row.key} className={cn('block rounded-xl border p-3', row.keep ? 'border-ink-600' : 'border-ink-700 opacity-50')}>
                <span className="flex items-center gap-2 text-sm font-medium text-white">
                  <input type="checkbox" checked={row.keep} onChange={event => setSkills(rows => rows.map((item, at) => (at === index ? { ...item, keep: event.target.checked } : item)))} />
                  {SKILL_TITLES[row.key] ?? row.key}
                </span>
                <Textarea rows={3} className="mt-2" value={row.content}
                  onChange={event => setSkills(rows => rows.map((item, at) => (at === index ? { ...item, content: event.target.value } : item)))} />
              </label>
            ))}
            {about.content && (
              <label className={cn('block rounded-xl border p-3', about.keep ? 'border-ink-600' : 'border-ink-700 opacity-50')}>
                <span className="flex items-center gap-2 text-sm font-medium text-white">
                  <input type="checkbox" checked={about.keep} onChange={event => setAbout({ ...about, keep: event.target.checked })} /> About us (custom topic)
                </span>
                <Textarea rows={3} className="mt-2" value={about.content} onChange={event => setAbout({ ...about, content: event.target.value })} />
              </label>
            )}
          </div>
        </Card>
      )}

      {services.length > 0 && (
        <Section title={`Services (${services.filter(row => row.keep).length})`}>
          <CheckList rows={services.map(row => ({ keep: row.keep, title: row.service.name, detail: row.service.description }))}
            onToggle={(index, keep) => setServices(rows => rows.map((row, at) => (at === index ? { ...row, keep } : row)))} />
        </Section>
      )}

      {faqs.length > 0 && (
        <Section title={`FAQs (${faqs.filter(row => row.keep).length})`}>
          <CheckList rows={faqs.map(row => ({ keep: row.keep, title: row.faq.question, detail: row.faq.answer }))}
            onToggle={(index, keep) => setFaqs(rows => rows.map((row, at) => (at === index ? { ...row, keep } : row)))} />
        </Section>
      )}

      {socials.length > 0 && (
        <Section title="Social media" keep={keepSocials} onKeep={setKeepSocials}>
          <ul className="space-y-1 text-sm">
            {socials.map(([network, link]) => <li key={network}><span className="capitalize text-gray-300">{network}:</span> <a href={link} target="_blank" rel="noreferrer" className="text-brand-bright hover:underline">{link}</a></li>)}
          </ul>
          <p className="mt-2 text-xs text-muted">Saved to your business so your AI can share your videos later.</p>
        </Section>
      )}

      <div className="flex justify-end">
        <Button size="lg" loading={saving} onClick={() => void save()}>Import selected</Button>
      </div>
    </div>
  );
}

function Section({ title, keep, onKeep, children }: { title: string; keep?: boolean; onKeep?: (keep: boolean) => void; children: ReactNode }) {
  return (
    <Card className={cn('p-5', keep === false && 'opacity-60')}>
      <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
        {onKeep && <input type="checkbox" checked={keep} onChange={event => onKeep(event.target.checked)} aria-label={`Import ${title}`} />}
        {title}
      </div>
      {children}
    </Card>
  );
}

function CheckList({ rows, onToggle }: { rows: { keep: boolean; title: string; detail: string }[]; onToggle: (index: number, keep: boolean) => void }) {
  return (
    <ul className="space-y-2">
      {rows.map((row, index) => (
        <li key={index}>
          <label className={cn('flex items-start gap-2 text-sm', !row.keep && 'opacity-50')}>
            <input type="checkbox" checked={row.keep} onChange={event => onToggle(index, event.target.checked)} className="mt-1" />
            <span><span className="text-white">{row.title}</span>{row.detail && <span className="block text-xs text-muted">{row.detail}</span>}</span>
          </label>
        </li>
      ))}
    </ul>
  );
}
