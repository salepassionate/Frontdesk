import Link from 'next/link';
import {
  ArrowRight, BarChart3, Building2, Calendar, Check, ChevronDown, Globe, Headset, Instagram, Linkedin, Lock,
  MessageSquare, Phone, Play, ShieldCheck, TrendingUp, Twitter, Users, type LucideIcon,
} from 'lucide-react';
import { LandingNav } from '@/components/landing/LandingNav';
import { Typewriter } from '@/components/landing/Typewriter';
import { HeroGraphic } from '@/components/landing/HeroGraphic';
import { CountUp } from '@/components/landing/CountUp';
import { DemoButton, DemoWidget } from '@/components/landing/DemoButton';
import { IndustryShowcase } from '@/components/landing/IndustryShowcase';
import { APP_NAME, INDUSTRIES, PLANS, formatPlanPrice, BRAND } from '@/constants';
import { cn } from '@/lib/utils';

// Marketing landing page (docs/APP_SPEC.md A1).

const CONTACT_EMAIL = BRAND.contactEmail;

const FEATURES: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Phone, title: 'Instant Call Answering', text: 'Every call answered in under 2 seconds, day or night. No missed calls, no voicemails, no lost customers.' },
  { icon: MessageSquare, title: 'Telegram AI Sales & Receptionist', text: 'Connect your own Telegram bot. The AI answers inquiries 24/7, delivers service photo albums, checks availability, and books appointments straight from Telegram.' },
  { icon: Calendar, title: 'Appointments Booked Automatically', text: 'The AI checks your live availability and books appointments, consultations, test drives or visits — whatever your business calls them.' },
  { icon: Users, title: 'Lead Qualification', text: 'Asks the right questions for your industry and captures every lead and callback request before they reach your team.' },
  { icon: BarChart3, title: 'Full Call Intelligence', text: 'Transcripts, sentiment, bookings and leads delivered to your dashboard the moment the call ends.' },
  { icon: Globe, title: 'Online Storefront', text: 'Publish a branded catalog page. Customers browse, inquire, book and buy — any time, without waiting on hold.' },
  { icon: ShieldCheck, title: 'Enterprise Security', text: "Row-level isolation and encrypted keys. Each business's data is fully separated and protected." },
];

const STEPS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Building2, title: 'Add Your Business', text: 'Pick your industry, then add services, pricing, catalog items and opening hours.' },
  { icon: Headset, title: 'Configure Your AI Agent', text: 'Choose a voice, language and personality, and brief the AI on how to handle callers.' },
  { icon: Globe, title: 'Embed on Any Site', text: 'Two lines of code. Works with WordPress, Webflow or any custom site.' },
  { icon: TrendingUp, title: 'Watch Leads Flow In', text: 'Every inquiry captured, qualified and delivered to you as a ready-to-close lead.' },
];

const WHY_AGAR = [
  { icon: Globe, title: 'Bilingual by default', text: 'Your AI greets and sells in Amharic and English from day one — no translation setup required.', metric: 'English & አማርኛ' },
  { icon: MessageSquare, title: 'Telegram-native', text: "Customers message your business where they already are. No app to download, no account to create.", metric: 'No app required' },
  { icon: ShieldCheck, title: 'Built for local payments', text: 'Telebirr and bank transfer, with screenshot or on-delivery confirmation — how Ethiopian shops actually get paid.', metric: 'Telebirr · CBE Birr' },
];

const SHARED_FEATURES = ['Orders & appointment booking automation', 'Lead & callback capture', 'Analytics dashboard', 'Telegram storefront & embeddable widget'];
const PRICING = [
  { plan: PLANS.free, blurb: 'Everything you need to get started.', limits: ['1 AI voice agent', '5 bookings'], cta: 'Start Free', popular: false },
  { plan: PLANS.pro, blurb: 'For growing businesses with more agents.', limits: ['10 AI voice agents', '99 bookings'], cta: 'Get Started', popular: true },
  { plan: PLANS.business, blurb: 'For multi-location and high-volume businesses.', limits: ['Unlimited AI voice agents', 'Unlimited bookings'], cta: 'Get Started', popular: false },
];

const DEMO_QUESTIONS = [
  'What services do you offer?',
  'How much does it cost and how long does it take?',
  'Can I book an appointment for this Saturday?',
  'Which areas do you cover?',
];

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <div className="text-xs font-semibold tracking-[0.2em] text-brand-bright">{children}</div>;
}

export default function LandingPage() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-ink-950 text-gray-300">
      <LandingNav />
      <DemoWidget />

      {/* Hero */}
      <section className="relative flex min-h-screen items-center pt-16">
        <div className="pointer-events-none absolute -left-40 top-20 h-[500px] w-[500px] rounded-full bg-brand/15 blur-[120px]" />
        <div className="mx-auto grid w-full max-w-7xl items-center gap-12 px-6 py-16 lg:grid-cols-2">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-brand/30 bg-brand/10 px-3 py-1 text-[11px] font-semibold tracking-[0.14em] text-brand-bright">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-bright" /> REAL-TIME AI VOICE &amp; TELEGRAM CHAT
            </span>
            <h1 className="mt-6 min-h-[2.1em] font-display text-6xl leading-[1.02] text-white xl:text-7xl">
              Your AI agent<br />
              <Typewriter className="text-brand-rose"
                phrases={['never misses a sale.', 'answers every inquiry.', 'takes every order.', 'books every appointment.']} />
            </h1>
            <p className="mt-6 max-w-xl text-lg text-gray-400">
              {APP_NAME} answers every inquiry on Telegram and by phone, takes orders or books appointments, and captures every lead automatically — in Amharic and English.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/signup" className="inline-flex items-center gap-2 rounded-field bg-primary-gradient px-5 py-3 text-sm font-semibold text-white shadow-glow transition hover:brightness-110">
                Start Free — No Card Needed <ArrowRight className="h-4 w-4" />
              </Link>
              <a href="#demo" className="inline-flex items-center gap-2 rounded-field border border-ink-600 bg-ink-850 px-5 py-3 text-sm font-semibold text-white transition hover:border-ink-500">
                <Play className="h-4 w-4 fill-brand text-brand" /> Watch Demo
              </a>
            </div>
            <div className="mt-10 flex flex-wrap items-center gap-5 text-sm">
              <span className="flex items-center gap-1.5 text-xs text-gray-400"><Users className="h-3.5 w-3.5 text-brand-bright" /> Built for Ethiopian shops &amp; service businesses</span>
              <span className="hidden h-8 w-px bg-ink-700 sm:block" />
              <span className="flex items-center gap-1.5 text-xs text-gray-400"><Lock className="h-3.5 w-3.5 text-brand-bright" /> Encrypted &amp; isolated per business</span>
            </div>
          </div>
          <HeroGraphic />
        </div>
        <a href="#features" aria-label="Scroll down" className="absolute bottom-6 left-1/2 -translate-x-1/2 animate-bounce text-gray-600"><ChevronDown className="h-6 w-6" /></a>
      </section>

      {/* Stats band */}
      <section className="border-y border-white/5 bg-ink-850">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-8 px-6 py-12 text-center md:grid-cols-4">
          {[
            { value: <CountUp value={INDUSTRIES.length} />, label: 'Industries Supported' },
            { value: <CountUp value={0} />, label: 'Missed Calls' },
            { value: '24/7', label: 'Calls Answered' },
            { value: <CountUp value={30} suffix="s" />, label: 'Setup Time' },
          ].map(stat => (
            <div key={stat.label}>
              <div className="font-display text-5xl text-white">{stat.value}</div>
              <div className="mt-2 text-sm text-muted">{stat.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-7xl scroll-mt-20 px-6 py-24">
        <Eyebrow>PLATFORM FEATURES</Eyebrow>
        <h2 className="mt-4 font-display text-5xl leading-tight text-white">Everything your business<br />needs to <span className="text-brand-rose">capture every deal.</span></h2>
        <p className="mt-5 max-w-2xl text-gray-400">From the first ring to a confirmed booking — {APP_NAME} handles the entire customer acquisition funnel while your team focuses on what they do best.</p>
        <div className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }, index) => (
            <div key={title} className="group relative overflow-hidden rounded-card border border-ink-700 bg-ink-800 p-7 transition hover:-translate-y-1 hover:border-brand/40 hover:shadow-glow-sm">
              <span className="absolute right-5 top-3 font-display text-6xl text-white/[0.04]">{String(index + 1).padStart(2, '0')}</span>
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand/15 text-brand-bright"><Icon className="h-5 w-5" /></span>
              <h3 className="mt-5 text-lg font-semibold text-white">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-400">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="scroll-mt-20 border-y border-white/5 bg-ink-850 py-24">
        <div className="mx-auto max-w-7xl px-6 text-center">
          <Eyebrow>QUICK SETUP</Eyebrow>
          <h2 className="mt-4 font-display text-5xl text-white">From zero to live in 30 minutes.</h2>
          <p className="mx-auto mt-5 max-w-2xl text-gray-400">No engineering required. No API keys to manage. Just your business details and you are ready.</p>
          <div className="relative mt-16 grid gap-10 md:grid-cols-4">
            <div className="absolute left-[12%] right-[12%] top-8 hidden h-px bg-gradient-to-r from-brand/0 via-brand to-brand/0 md:block" />
            {STEPS.map(({ icon: Icon, title, text }, index) => (
              <div key={title} className="relative flex flex-col items-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-2xl border border-brand/50 bg-ink-900 text-brand-bright shadow-glow-sm"><Icon className="h-6 w-6" /></span>
                <div className="mt-5 text-[11px] font-semibold tracking-[0.18em] text-brand-bright">STEP {String(index + 1).padStart(2, '0')}</div>
                <h3 className="mt-2 text-lg font-semibold text-white">{title}</h3>
                <p className="mt-2 text-sm text-gray-400">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Schema-Driven Multi-Industry & Telegram Bot Showcase */}
      <IndustryShowcase />

      {/* Why Agar */}
      <section className="mx-auto max-w-7xl px-6 py-24">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <Eyebrow>WHY {APP_NAME.toUpperCase()}</Eyebrow>
            <h2 className="mt-4 font-display text-5xl leading-tight text-white">Built for how Ethiopian<br /><span className="text-brand-rose">businesses actually sell.</span></h2>
          </div>
        </div>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {WHY_AGAR.map(item => (
            <figure key={item.title} className="relative overflow-hidden rounded-card border border-ink-700 bg-ink-800 p-7">
              <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-brand to-transparent" />
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand/15 text-brand-bright"><item.icon className="h-5 w-5" /></span>
              <h3 className="mt-5 text-lg font-semibold text-white">{item.title}</h3>
              <blockquote className="mt-2 text-sm leading-relaxed text-gray-400">{item.text}</blockquote>
              <span className="mt-5 inline-block rounded-full bg-brand/10 px-3 py-1 text-xs font-semibold text-brand-bright">{item.metric}</span>
            </figure>
          ))}
        </div>
      </section>

      {/* Live demo */}
      <section id="demo" className="scroll-mt-20 border-y border-white/5 bg-ink-850 py-24">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-6 lg:grid-cols-2">
          <div>
            <Eyebrow>LIVE DEMO</Eyebrow>
            <h2 className="mt-4 font-display text-5xl leading-tight text-white">Talk to the AI<br /><span className="text-brand-rose">right now.</span></h2>
            <p className="mt-5 max-w-lg text-gray-400">Click the phone widget in the bottom-right. Ask about services, pricing, or book an appointment. No login required.</p>
            <ul className="mt-8 space-y-3">
              {DEMO_QUESTIONS.map(question => (
                <li key={question} className="flex items-center gap-3 text-sm italic text-gray-300">
                  <MessageSquare className="h-4 w-4 shrink-0 text-brand-bright" /> “{question}”
                </li>
              ))}
            </ul>
            <div className="mt-8"><DemoButton /></div>
          </div>
          <div className="overflow-hidden rounded-card border border-ink-700 bg-ink-900 shadow-2xl">
            <div className="flex items-center gap-2 border-b border-ink-700 px-4 py-3">
              <span className="h-3 w-3 rounded-full bg-red-500/80" /><span className="h-3 w-3 rounded-full bg-amber-500/80" /><span className="h-3 w-3 rounded-full bg-green-500/80" />
              <span className="ml-3 font-mono text-xs text-muted">index.html</span>
            </div>
            <pre className="overflow-x-auto p-6 font-mono text-[13px] leading-7"><code>
              <span className="text-gray-600">{'<!-- 1. Load the widget -->'}</span>{'\n'}
              <span className="text-brand-bright">{'<script'}</span> <span className="text-amber-300">src</span>=<span className="text-green-400">&quot;/widget.js&quot;</span><span className="text-brand-bright">{'></script>'}</span>{'\n\n'}
              <span className="text-gray-600">{'<!-- 2. Initialize -->'}</span>{'\n'}
              <span className="text-brand-bright">{'<script>'}</span>{'\n'}
              {'  '}<span className="text-emerald-400">{BRAND.name}</span>.<span className="text-amber-300">init</span>({'{'}{'\n'}
              {'    '}businessId: <span className="text-green-400">&quot;your-business-id&quot;</span>,{'\n'}
              {'    '}position: <span className="text-green-400">&quot;bottom-right&quot;</span>{'\n'}
              {'  '}{'}'});{'\n'}
              <span className="text-brand-bright">{'</script>'}</span>
            </code></pre>
            <div className="border-t border-ink-700 px-6 py-3 text-xs text-muted">Works on any website · No server setup · Live in 30 seconds</div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-7xl scroll-mt-20 px-6 py-24 text-center">
        <Eyebrow>PRICING</Eyebrow>
        <h2 className="mt-4 font-display text-5xl text-white">Simple, honest pricing.</h2>
        <p className="mt-5 text-gray-400">No setup fees, no hidden costs. Priced in Birr for Ethiopian businesses.</p>
        <div className="mt-14 grid gap-5 text-left md:grid-cols-3">
          {PRICING.map(({ plan, blurb, limits, cta, popular }) => (
            <div key={plan.name} className={cn('relative flex flex-col rounded-card border bg-ink-800 p-8',
              popular ? 'border-brand shadow-glow' : 'border-ink-700')}>
              {popular && <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-brand px-3 py-1 text-[10px] font-bold tracking-[0.16em] text-white">MOST POPULAR</span>}
              <h3 className="text-lg font-semibold text-white">{plan.name}</h3>
              <p className="mt-1 text-sm text-muted">{blurb}</p>
              <div className="mt-6 font-display text-5xl text-white">{plan.price === 0 ? 'Free' : formatPlanPrice(plan.price)}{plan.price > 0 && <span className="font-sans text-base text-muted">/month</span>}</div>
              <ul className="mt-6 flex-1 space-y-3 text-sm">
                {[...limits, ...SHARED_FEATURES].map(feature => (
                  <li key={feature} className="flex items-center gap-2.5 text-gray-300"><Check className="h-4 w-4 text-brand-bright" />{feature}</li>
                ))}
              </ul>
              <Link href="/signup" className={cn('mt-8 rounded-field py-3 text-center text-sm font-semibold transition',
                popular ? 'bg-primary-gradient text-white shadow-glow-sm hover:brightness-110' : 'border border-ink-600 text-white hover:border-ink-500')}>{cta}</Link>
            </div>
          ))}
        </div>
        <p className="mt-10 text-sm text-muted">Questions? <a href={`mailto:${CONTACT_EMAIL}`} className="text-brand-bright">{CONTACT_EMAIL}</a></p>
      </section>

      {/* Final CTA */}
      <section className="px-6 pb-24">
        <div className="relative mx-auto max-w-5xl overflow-hidden rounded-[24px] border border-brand/30 bg-gradient-to-b from-brand/15 to-ink-850 px-8 py-16 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-brand text-white shadow-glow"><Phone className="h-6 w-6" /></span>
          <h2 className="mt-6 font-display text-5xl leading-tight text-white">Stop losing customers<br /><span className="text-brand-rose">to voicemail.</span></h2>
          <p className="mx-auto mt-5 max-w-xl text-gray-400">Answer every call, 24 hours a day — for any kind of business. Setup takes 30 minutes — no engineering required.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/signup" className="inline-flex items-center gap-2 rounded-field bg-primary-gradient px-6 py-3 text-sm font-semibold text-white shadow-glow transition hover:brightness-110">Get Started Free <ArrowRight className="h-4 w-4" /></Link>
            <Link href="/login" className="rounded-field border border-ink-600 bg-ink-900 px-6 py-3 text-sm font-semibold text-white hover:border-ink-500">Sign In</Link>
          </div>
          <p className="mt-6 text-xs text-muted">No credit card required · Free plan available · Live in 30 minutes</p>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/5">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 py-14 md:grid-cols-[2fr_1fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-white font-black text-sm">{BRAND.symbol}</span>
              <span className="text-[15px] font-bold text-white">{BRAND.name}{BRAND.amharicName && <span className="text-brand-bright"> ({BRAND.amharicName})</span>}</span>
            </div>
            <p className="mt-4 max-w-xs text-sm text-muted">{BRAND.description}</p>
            <div className="mt-5 flex gap-2">
              {[Twitter, Linkedin, Instagram].map((Icon, index) => (
                <span key={index} className="flex h-9 w-9 items-center justify-center rounded-lg border border-ink-700 text-gray-500 transition hover:text-white"><Icon className="h-4 w-4" /></span>
              ))}
            </div>
          </div>
          {[
            { title: 'PRODUCT', links: ['Features', 'Pricing', 'Integrations', 'Changelog'] },
            { title: 'COMPANY', links: ['About', 'Careers', 'Blog', 'Press'] },
            { title: 'LEGAL', links: ['Privacy Policy', 'Terms of Service', 'Cookie Policy'] },
          ].map(column => (
            <div key={column.title}>
              <div className="label-caps">{column.title}</div>
              <ul className="mt-4 space-y-2.5 text-sm">
                {column.links.map(link => <li key={link}><span className="cursor-default text-gray-400 hover:text-white">{link}</span></li>)}
              </ul>
            </div>
          ))}
        </div>
        <div className="border-t border-white/5">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-6 text-xs text-muted">
            <span>© {new Date().getFullYear()} {APP_NAME}. All rights reserved.</span>
            <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-green-400" /> All systems operational</span>
            <span className="flex gap-5"><span>Privacy Policy</span><span>Terms of Service</span></span>
          </div>
        </div>
      </footer>
    </div>
  );
}
