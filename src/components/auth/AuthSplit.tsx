import { BarChart3, Calendar, Lock, Phone } from 'lucide-react';
import { BrandMark } from '@/components/brand/BrandMark';
import { BRAND } from '@/config/brand';

// Left half of the business auth pages (docs/APP_SPEC.md B1).
const POINTS = [
  { icon: Phone, title: 'Never miss a client inquiry', text: 'AI answers 24/7, even after office hours' },
  { icon: Calendar, title: 'Auto-book appointments & services', text: 'Clients schedule while they talk' },
  { icon: BarChart3, title: 'Real-time analytics', text: 'Track calls, leads & conversions' },
];

export function AuthSplit({ children }: { children: React.ReactNode }) {
  return (
    <main className="grid min-h-screen bg-ink-950 lg:grid-cols-2">
      <section className="relative hidden flex-col justify-between overflow-hidden border-r border-ink-700 p-12 lg:flex">
        <div className="pointer-events-none absolute -bottom-40 left-1/2 h-96 w-[130%] -translate-x-1/2 rounded-full bg-gradient-to-r from-brand/20 via-brand-bright/15 to-brand-night/10 blur-3xl" />
        <BrandMark />
        <div className="relative max-w-lg">
          <h1 className="text-5xl font-bold leading-tight text-white">
            Your business&apos;s<br />
            <span className="bg-gradient-to-r from-brand-bright to-brand bg-clip-text text-transparent">24/7 partner{BRAND.amharicName && ` (${BRAND.amharicName})`}</span><br />
            never sleeps.
          </h1>
          <p className="mt-5 text-base text-gray-400">{BRAND.heroSubheadline}</p>
          <ul className="mt-10 space-y-5">
            {POINTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex items-start gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-ink-700 bg-ink-800 text-brand-bright"><Icon className="h-4 w-4" /></span>
                <div><div className="text-sm font-semibold text-white">{title}</div><div className="text-sm text-muted">{text}</div></div>
              </li>
            ))}
          </ul>
        </div>
        <div className="relative flex items-center gap-2 text-xs text-muted"><Lock className="h-3.5 w-3.5" /> Encrypted credentials · Isolated per business</div>
      </section>
      <section className="flex items-center justify-center p-6">
        <div className="relative w-full max-w-md overflow-hidden rounded-card border border-ink-700 bg-ink-800 p-8 shadow-2xl">
          <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-brand via-brand-bright to-brand" />
          {children}
        </div>
      </section>
    </main>
  );
}
