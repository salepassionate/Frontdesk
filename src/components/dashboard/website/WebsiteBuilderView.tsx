'use client';

import { useCallback, useEffect, useState } from 'react';
import { Ban, Check, CheckCircle2, ExternalLink, Eye, Globe, Loader2, Lock, Pencil, Save, Shield, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { PageSkeleton } from '@/components/ui/Feedback';
import { useToast } from '@/components/ui/Toast';
import { useDashboard } from '@/components/dashboard/DashboardContext';
import { StripeCheckout } from '@/components/payments/StripeCheckout';
import { SiteRenderer } from '@/components/website/SiteRenderer';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';
import { FONTS, SLUG_PATTERN, TEMPLATES, type SiteContent, type TemplateId, type Website } from '@/lib/website';
import { ImageField, Label, ListEditor, Section, Stars, Text } from './BuilderFields';

type Data = {
  website: Website & { saved: boolean };
  agents: { id: string; name: string; is_active: boolean }[];
  business: { id: string; name: string; industry_id: string };
  checkout: { mode: 'stripe' | 'dev' | 'none'; price: number };
};

const THUMBS: Record<TemplateId, string> = {
  clarity: 'bg-gradient-to-br from-white to-[#f3e8e8]', pulse: 'bg-gradient-to-br from-[#151a3a] to-[#2a0a0e]', serenity: 'bg-gradient-to-br from-[#f7f3f0] to-[#e9dcd2]',
};

/** Website Builder (APP_SPEC C18): design + content editor with live preview, publish ($29/mo). */
export function WebsiteBuilderView() {
  const toast = useToast();
  const { terms } = useDashboard();
  const [data, setData] = useState<Data | null>(null);
  const [site, setSite] = useState<Website | null>(null);
  const [previewOnly, setPreviewOnly] = useState(false);
  const [open, setOpen] = useState<string | null>('Branding');
  const [saving, setSaving] = useState<'idle' | 'busy' | 'saved'>('idle');
  const [slugState, setSlugState] = useState<'ok' | 'taken' | 'invalid' | 'checking'>('ok');
  const [publishing, setPublishing] = useState(false);

  const load = useCallback(async () => {
    try { const loaded = await api<Data>('/api/website'); setData(loaded); setSite(loaded.website); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }, [toast]);
  useEffect(() => { void load(); }, [load]);

  // Debounced "✓ Available" check while typing the site URL.
  useEffect(() => {
    if (!site) return;
    if (!SLUG_PATTERN.test(site.slug)) { setSlugState('invalid'); return; }
    setSlugState('checking');
    const timer = setTimeout(() => {
      void api<{ available: boolean }>(`/api/website/slug?slug=${encodeURIComponent(site.slug)}`)
        .then(result => setSlugState(result.available ? 'ok' : 'taken')).catch(() => setSlugState('ok'));
    }, 400);
    return () => clearTimeout(timer);
  }, [site?.slug]); // eslint-disable-line react-hooks/exhaustive-deps

  async function save() {
    if (!site) return false;
    setSaving('busy');
    try {
      await api('/api/website', { method: 'PUT', body: site });
      setSaving('saved');
      setTimeout(() => setSaving('idle'), 1500);
      setData(current => current && { ...current, website: { ...current.website, ...site, saved: true } });
      return true;
    } catch (issue) { toast.error(errorMessage(issue)); setSaving('idle'); return false; }
  }

  async function unpublish() {
    try { await api('/api/website/unpublish', { method: 'POST' }); toast.success('Website unpublished'); await load(); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }

  if (!data || !site) return <PageSkeleton />;
  const live = data.website.is_published;
  const set = <K extends keyof Website>(key: K, value: Website[K]) => setSite({ ...site, [key]: value });
  const setContent = <K extends keyof SiteContent>(key: K, value: SiteContent[K]) => setSite({ ...site, content: { ...site.content, [key]: value } });
  const c = site.content;
  const toggle = (name: string) => setOpen(open === name ? null : name);
  const bookLabel = `Book ${terms.appointment}`;

  return (
    <div className="-m-6 flex h-[calc(100vh-64px)] flex-col">
      <div className="flex flex-wrap items-center gap-3 border-b border-ink-700 bg-ink-850 px-5 py-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-crimson/15 text-crimson-bright"><Globe className="h-4 w-4" /></span>
        <div className="min-w-0">
          <div className="text-sm font-semibold text-white">Website Builder</div>
          <div className={cn('text-xs', live ? 'text-green-400' : 'text-muted')}>
            {live ? <>● Live at /sites/{data.website.slug}</> : <><Lock className="mr-1 inline h-3 w-3" />Design free · upgrade to publish</>}
          </div>
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => setPreviewOnly(!previewOnly)}>{previewOnly ? <><Pencil className="h-3.5 w-3.5" /> Edit</> : <><Eye className="h-3.5 w-3.5" /> Preview</>}</Button>
          <Button size="sm" variant="secondary" loading={saving === 'busy'} onClick={() => void save()}>{saving === 'saved' ? <><Check className="h-3.5 w-3.5" /> Saved!</> : <><Save className="h-3.5 w-3.5" /> Save</>}</Button>
          {live ? (
            <>
              <Button size="sm" variant="danger" onClick={() => void unpublish()}><Ban className="h-3.5 w-3.5" /> Unpublish</Button>
              <a href={`/sites/${data.website.slug}`} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-field bg-primary-gradient px-3 text-xs font-semibold text-white"><ExternalLink className="h-3.5 w-3.5" /> View Live</a>
            </>
          ) : (
            <Button size="sm" onClick={() => void save().then(saved => saved && setPublishing(true))}><Eye className="h-3.5 w-3.5" /> Publish</Button>
          )}
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        {!previewOnly && (
          <aside className="w-[340px] shrink-0 overflow-y-auto border-r border-ink-700 bg-ink-850">
            <div className="space-y-4 border-b border-ink-700 p-4">
              <div className="label-caps">Design</div>
              <div>
                <Label>Template</Label>
                <div className="grid grid-cols-3 gap-2">
                  {TEMPLATES.map(template => (
                    <button key={template.id} type="button" onClick={() => set('template', template.id)}
                      className={cn('overflow-hidden rounded-xl border-2 text-left', site.template === template.id ? 'border-crimson' : 'border-ink-700 hover:border-ink-600')}>
                      <div className={cn('h-12', THUMBS[template.id])} />
                      <div className="p-1.5"><div className="text-[11px] font-semibold text-white">{template.name}</div><div className="text-[9px] leading-tight text-muted">{template.descriptor}</div></div>
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {([['primary_color', 'Primary Color'], ['secondary_color', 'Secondary Color']] as const).map(([key, label]) => (
                  <label key={key}><Label>{label}</Label>
                    <div className="flex items-center gap-2"><input type="color" value={site[key]} onChange={event => set(key, event.target.value)} className="h-8 w-9 cursor-pointer rounded border border-ink-600 bg-transparent" aria-label={label} />
                      <input className="field px-2 py-1.5 font-mono text-xs" value={site[key]} onChange={event => set(key, event.target.value)} aria-label={`${label} hex`} /></div>
                  </label>
                ))}
              </div>
              <label className="block"><Label>Font</Label>
                <select className="field text-[13px]" value={site.font} onChange={event => set('font', event.target.value as Website['font'])}>
                  {FONTS.map(font => <option key={font} value={font}>{font}{font === 'Inter' ? ' (Sans)' : ''}</option>)}
                </select>
              </label>
              <label className="block"><Label>Site URL</Label>
                <div className="flex items-center rounded-field bg-field pl-3 text-[13px] text-gray-500">/sites/
                  <input className="w-full bg-transparent px-1 py-2.5 text-gray-100 outline-none" value={site.slug} onChange={event => set('slug', event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))} />
                </div>
                <div className={cn('mt-1 text-[11px]', slugState === 'ok' ? 'text-green-400' : slugState === 'checking' ? 'text-muted' : 'text-crimson-bright')}>
                  {slugState === 'ok' ? '✓ Available' : slugState === 'checking' ? 'Checking…' : slugState === 'taken' ? 'Already taken' : '3–48 lowercase letters, numbers or dashes'}
                </div>
              </label>
              <label className="block"><Label>AI Agent</Label>
                <select className="field text-[13px]" value={site.agent_id ?? ''} onChange={event => set('agent_id', event.target.value || null)}>
                  <option value="">No agent</option>
                  {data.agents.map(agent => <option key={agent.id} value={agent.id}>{agent.name}</option>)}
                </select>
              </label>
            </div>

            <div className="label-caps px-4 pt-4">Content</div>
            <Section title="Branding" open={open === 'Branding'} onToggle={() => toggle('Branding')}>
              <ImageField label="Logo · 1:1 recommended" value={c.logo} onChange={url => setContent('logo', url)} />
              <Text label="Site Title" value={c.title} onChange={value => setContent('title', value)} placeholder="Your Business Name" />
              <Text label="Site Description" value={c.description} onChange={value => setContent('description', value)} placeholder="A short tagline shown in search engines and browser tabs." multiline />
            </Section>
            <Section title="Hero Section" open={open === 'Hero'} onToggle={() => toggle('Hero')}>
              <Text label="Headline" value={c.hero.headline} onChange={value => setContent('hero', { ...c.hero, headline: value })} />
              <Text label="Subheadline" value={c.hero.subheadline} onChange={value => setContent('hero', { ...c.hero, subheadline: value })} multiline />
              <ImageField label="Hero Image · 4:3 recommended" value={c.hero.image} onChange={url => setContent('hero', { ...c.hero, image: url })} />
              <div className="grid grid-cols-2 gap-2">
                <Text label="CTA Primary" value={c.hero.ctaPrimary} onChange={value => setContent('hero', { ...c.hero, ctaPrimary: value })} />
                <Text label="CTA Secondary" value={c.hero.ctaSecondary} onChange={value => setContent('hero', { ...c.hero, ctaSecondary: value })} />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <Text label="Years Exp." value={c.hero.years} onChange={value => setContent('hero', { ...c.hero, years: value })} />
                <Text label="Clients Served" value={c.hero.clients} onChange={value => setContent('hero', { ...c.hero, clients: value })} />
                <Text label="Satisfaction %" value={c.hero.satisfaction} onChange={value => setContent('hero', { ...c.hero, satisfaction: value })} />
              </div>
            </Section>
            <Section title="About Section" open={open === 'About'} onToggle={() => toggle('About')}>
              <Text label="Mission" value={c.about.mission} onChange={value => setContent('about', { ...c.about, mission: value })} multiline />
              <Text label="Story (optional)" value={c.about.story} onChange={value => setContent('about', { ...c.about, story: value })} multiline />
              <ImageField label="About Photo · 4:3 recommended" value={c.about.image} onChange={url => setContent('about', { ...c.about, image: url })} />
              <Text label="Trust Badges (one per line)" value={c.about.badges.join('\n')} multiline
                onChange={value => setContent('about', { ...c.about, badges: value.split('\n') })} />
            </Section>
            <Section title="Services" open={open === 'Services'} onToggle={() => toggle('Services')}>
              <ListEditor items={c.services} onChange={items => setContent('services', items)} title="Service" addLabel="Add Service"
                blank={{ icon: '✨', name: 'New Service', description: '', duration: '60 min', price: '' }}
                render={(item, update) => (
                  <>
                    <div className="grid grid-cols-[60px_1fr] gap-2"><Text label="Icon" value={item.icon} onChange={icon => update({ icon })} /><Text label="Name" value={item.name} onChange={name => update({ name })} /></div>
                    <Text label="Description" value={item.description} onChange={description => update({ description })} multiline />
                    <div className="grid grid-cols-2 gap-2"><Text label="Duration" value={item.duration} onChange={duration => update({ duration })} /><Text label="Price" value={item.price} onChange={price => update({ price })} /></div>
                  </>
                )} />
            </Section>
            <Section title="Team Members" open={open === 'Team'} onToggle={() => toggle('Team')}>
              <ListEditor items={c.team} onChange={items => setContent('team', items)} title="Member" addLabel="Add Team Member"
                blank={{ name: 'New Member', role: '', bio: '', photo: '' }}
                render={(item, update) => (
                  <>
                    <Text label="Name" value={item.name} onChange={name => update({ name })} />
                    <Text label="Role / Title" value={item.role} onChange={role => update({ role })} />
                    <Text label="Bio" value={item.bio} onChange={bio => update({ bio })} multiline />
                    <ImageField label="Photo · 1:1 recommended" value={item.photo} onChange={photo => update({ photo })} />
                  </>
                )} />
            </Section>
            <Section title="Testimonials" open={open === 'Testimonials'} onToggle={() => toggle('Testimonials')}>
              <ListEditor items={c.testimonials} onChange={items => setContent('testimonials', items)} title="Review" addLabel="Add Testimonial"
                blank={{ name: '', quote: '', type: 'Client', rating: 5 }}
                render={(item, update) => (
                  <>
                    <Text label="Client Name" value={item.name} onChange={name => update({ name })} />
                    <Text label="Quote" value={item.quote} onChange={quote => update({ quote })} multiline />
                    <Text label="Client Type" value={item.type} onChange={type => update({ type })} />
                    <Stars value={item.rating} onChange={rating => update({ rating })} />
                  </>
                )} />
            </Section>
            <Section title="Partners & Lenders" open={open === 'Partners'} onToggle={() => toggle('Partners')}>
              {c.partners.map((partner, index) => (
                <div key={index} className="flex gap-2">
                  <input className="field text-[13px]" value={partner} aria-label={`Partner ${index + 1}`} onChange={event => setContent('partners', c.partners.map((entry, at) => (at === index ? event.target.value : entry)))} />
                  <button type="button" onClick={() => setContent('partners', c.partners.filter((_, at) => at !== index))} aria-label={`Remove ${partner}`} className="px-1 text-crimson/80 hover:text-crimson-bright"><X className="h-4 w-4" /></button>
                </div>
              ))}
              <button type="button" onClick={() => setContent('partners', [...c.partners, ''])} className="text-xs font-semibold text-crimson-bright hover:underline">+ Add Partner</button>
            </Section>
            <Section title="FAQ" open={open === 'FAQ'} onToggle={() => toggle('FAQ')}>
              <ListEditor items={c.faqs} onChange={items => setContent('faqs', items)} title="Q" addLabel="Add FAQ" blank={{ question: '', answer: '' }}
                render={(item, update) => (
                  <><Text label="Question" value={item.question} onChange={question => update({ question })} /><Text label="Answer" value={item.answer} onChange={answer => update({ answer })} multiline /></>
                )} />
            </Section>
            <Section title="Contact Info" open={open === 'Contact'} onToggle={() => toggle('Contact')}>
              <Text label="Phone" value={c.contact.phone} onChange={phone => setContent('contact', { ...c.contact, phone })} placeholder="(555) 123-4567" />
              <Text label="Email" value={c.contact.email} onChange={email => setContent('contact', { ...c.contact, email })} placeholder="hello@yourbusiness.com" />
              <Text label="Address" value={c.contact.address} onChange={address => setContent('contact', { ...c.contact, address })} />
              <Text label="Hours" value={c.contact.hours} onChange={hours => setContent('contact', { ...c.contact, hours })} />
              <Text label="Google Maps" value={c.contact.map} onChange={map => setContent('contact', { ...c.contact, map })} placeholder="e.g. 22.5452, 88.3217 or paste any Google Maps link" />
              <p className="text-[11px] text-muted">Tip: paste GPS coordinates for the most accurate pin location</p>
            </Section>
            <Section title="Footer" open={open === 'Footer'} onToggle={() => toggle('Footer')}>
              <Text label="Tagline" value={c.footer.tagline} onChange={tagline => setContent('footer', { tagline })} />
            </Section>
          </aside>
        )}
        <div className="min-w-0 flex-1 overflow-y-auto bg-ink-900">
          <div className="sticky top-0 z-30 border-b border-ink-700 bg-ink-900/90 px-4 py-2 text-xs text-muted backdrop-blur">Preview · {TEMPLATES.find(template => template.id === site.template)?.name} template</div>
          <div className="pointer-events-auto">
            <SiteRenderer template={site.template} primary={site.primary_color} secondary={site.secondary_color} font={site.font}
              content={c} businessName={data.business.name} bookLabel={bookLabel} preview />
          </div>
        </div>
      </div>

      {publishing && <PublishModal checkout={data.checkout} onClose={() => setPublishing(false)} onPublished={async () => { setPublishing(false); toast.success('Your website is live!'); await load(); }} />}
    </div>
  );
}

const INCLUDED = ['3 professional website templates', 'Full content & brand editor', 'AI voice widget embedded', 'Published at your custom URL', 'Renew anytime — cancel anytime'];

/** "Website Builder" $29/month checkout (platform Stripe), or the local test checkout. */
function PublishModal({ checkout, onClose, onPublished }: { checkout: Data['checkout']; onClose: () => void; onPublished: () => Promise<void> }) {
  const toast = useToast();
  const [intent, setIntent] = useState<{ clientSecret: string; publishableKey: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function start() {
    setBusy(true); setError('');
    try {
      const result = await api<{ published: boolean; clientSecret?: string; publishableKey?: string }>('/api/website/publish', { method: 'POST' });
      if (result.published) await onPublished();
      else setIntent({ clientSecret: result.clientSecret!, publishableKey: result.publishableKey! });
    } catch (issue) { setError(errorMessage(issue)); }
    finally { setBusy(false); }
  }

  // With Stripe keys the payment form is prepared straight away.
  useEffect(() => { if (checkout.mode === 'stripe') void start(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label="Website Builder" className="relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl border border-ink-700 bg-ink-800 p-6 shadow-2xl">
        <button onClick={onClose} aria-label="Close" className="absolute right-4 top-4 rounded-lg p-1.5 text-gray-400 hover:text-white"><X className="h-5 w-5" /></button>
        <h2 className="text-lg font-semibold text-white">Website Builder</h2>
        <p className="text-sm text-muted">Monthly subscription · Secure card payment</p>
        <div className="mt-5 rounded-xl border border-ink-700 bg-ink-850 p-4">
          <div className="flex items-baseline justify-between"><span className="text-sm text-gray-300">Monthly Subscription</span><span className="text-2xl font-bold text-white">${checkout.price.toFixed(2)}</span></div>
          <ul className="mt-3 space-y-1.5">{INCLUDED.map(line => <li key={line} className="flex items-center gap-2 text-sm text-gray-300"><CheckCircle2 className="h-4 w-4 text-green-400" />{line}</li>)}</ul>
        </div>
        <div className="mt-5">
          {checkout.mode === 'stripe' ? (
            intent ? (
              <StripeCheckout clientSecret={intent.clientSecret} publishableKey={intent.publishableKey} payLabel={`Pay $${checkout.price.toFixed(2)}`}
                note="🛡 Payments secured by Stripe · SSL encrypted"
                onPaid={async paymentIntentId => {
                  await api('/api/website/publish/confirm', { method: 'POST', body: { paymentIntentId } });
                  await onPublished();
                }} />
            ) : error ? <p className="text-sm text-crimson-bright">{error}</p>
              : <p className="flex items-center gap-2 text-sm text-muted"><Loader2 className="h-4 w-4 animate-spin" /> Preparing secure checkout...</p>
          ) : checkout.mode === 'dev' ? (
            <div className="space-y-3">
              <p className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                <Shield className="mt-0.5 h-4 w-4 shrink-0" />Local test checkout: no platform Stripe keys are set, so publishing here is free and nothing is charged (DEV_FREE_CHECKOUT=1).
              </p>
              {error && <p className="text-sm text-crimson-bright">{error}</p>}
              <Button className="w-full" loading={busy} onClick={() => void start().catch(issue => toast.error(errorMessage(issue)))}>Publish (test checkout — free)</Button>
            </div>
          ) : (
            <p className="text-sm text-crimson-bright">Payments are not set up yet. Add the platform Stripe keys (see docs/SETUP.md) to publish.</p>
          )}
        </div>
      </div>
    </div>
  );
}
