'use client';

import { useEffect, useState } from 'react';
import {
  BarChart3, Calendar, CheckCircle2, Globe, MessageSquare, Phone, ShieldCheck, Sparkles, Store, Users, Zap,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

// Animated "network" graphic beside the hero (docs/APP_SPEC.md A1): glowing
// phone core with a LIVE pill, labelled nodes on an orbit, floating chips,
// waveform and a rotating status line.
const NODES: { label: string; icon: LucideIcon }[] = [
  { label: 'ANY INDUSTRY', icon: Globe },
  { label: 'CALLS', icon: Phone },
  { label: 'STOREFRONT', icon: Store },
  { label: 'BOOKINGS', icon: Calendar },
  { label: 'SECURE', icon: ShieldCheck },
  { label: 'LEADS', icon: Users },
  { label: 'SERVICES', icon: Sparkles },
  { label: 'CHAT', icon: MessageSquare },
  { label: 'ANALYTICS', icon: BarChart3 },
];

const STATUSES = ['Answering inquiry...', 'Checking availability...', 'Answering questions...', 'Booking appointment...'];

export function HeroGraphic() {
  const [active, setActive] = useState(0);
  const [status, setStatus] = useState(0);
  useEffect(() => {
    const nodeTimer = setInterval(() => setActive(value => (value + 1) % NODES.length), 1400);
    const statusTimer = setInterval(() => setStatus(value => (value + 1) % STATUSES.length), 2600);
    return () => { clearInterval(nodeTimer); clearInterval(statusTimer); };
  }, []);

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[520px]">
      {/* grid + glow */}
      <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(220,38,38,0.18),transparent_65%)]" />
      <div className="absolute inset-[6%] rounded-full border border-white/5" />
      <div className="absolute inset-[22%] rounded-full border border-dashed border-crimson/20" />

      {/* orbit nodes with spokes */}
      {NODES.map(({ label, icon: Icon }, index) => {
        const angle = (index / NODES.length) * Math.PI * 2 - Math.PI / 2;
        const x = 50 + Math.cos(angle) * 42;
        const y = 50 + Math.sin(angle) * 42;
        const on = index === active;
        return (
          <div key={label} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${x}%`, top: `${y}%` }}>
            <div className="flex flex-col items-center gap-1.5">
              <span className={cn('flex h-10 w-10 items-center justify-center rounded-xl border transition duration-500',
                on ? 'border-crimson bg-crimson/20 text-crimson-bright shadow-glow' : 'border-ink-600 bg-ink-800/90 text-gray-500')}>
                <Icon className="h-4 w-4" />
              </span>
              <span className={cn('text-[9px] font-semibold tracking-[0.14em] transition', on ? 'text-crimson-bright' : 'text-gray-600')}>{label}</span>
            </div>
          </div>
        );
      })}

      {/* core */}
      <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center">
        <span className="absolute h-36 w-36 animate-ping rounded-full bg-crimson/10" />
        <span className="relative flex h-28 w-28 items-center justify-center rounded-full bg-gradient-to-br from-crimson-bright to-crimson-deeper shadow-[0_0_60px_-5px_rgba(220,38,38,0.8)]">
          <Phone className="h-10 w-10 text-white" />
        </span>
        <span className="relative -mt-3 flex items-center gap-1.5 rounded-full border border-crimson/50 bg-ink-900 px-2.5 py-0.5 text-[10px] font-bold tracking-widest text-white">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-crimson-bright" /> LIVE
        </span>
        <div className="mt-4 flex h-6 items-end gap-[3px]" aria-hidden>
          {Array.from({ length: 14 }, (_, index) => (
            <span key={index} className="w-[3px] animate-pulse rounded-full bg-crimson"
              style={{ height: `${30 + ((index * 37) % 70)}%`, animationDelay: `${index * 90}ms` }} />
          ))}
        </div>
        <span className="mt-2 flex items-center gap-1.5 whitespace-nowrap rounded-full border border-ink-600 bg-ink-850/90 px-3 py-1 text-[11px] text-gray-300">
          <span className="h-1.5 w-1.5 rounded-full bg-green-400" /> {STATUSES[status]}
        </span>
      </div>

      {/* floating chips */}
      <Chip className="left-[-8%] top-[1%]" icon={Zap} tint="text-crimson-bright" title="Answered in <2s" text="GPT-4o Realtime voice" />
      <Chip className="right-[-6%] top-[30%]" icon={Users} tint="text-amber-400" title="Lead Qualified" text="Budget $800k · 3 beds" />
      <Chip className="bottom-[10%] right-[2%]" icon={CheckCircle2} tint="text-green-400" title="Appointment Confirmed" text="Sat 2pm · Oak Street · Sarah" />
    </div>
  );
}

function Chip({ className, icon: Icon, tint, title, text }: {
  className: string; icon: LucideIcon; tint: string; title: string; text: string;
}) {
  return (
    <div className={cn('absolute flex items-center gap-2.5 rounded-xl border border-white/10 bg-ink-800/70 px-3 py-2 shadow-xl backdrop-blur-md', className)}>
      <Icon className={cn('h-4 w-4', tint)} />
      <div className="leading-tight">
        <div className="text-xs font-semibold text-white">{title}</div>
        <div className="text-[10px] text-muted">{text}</div>
      </div>
    </div>
  );
}
