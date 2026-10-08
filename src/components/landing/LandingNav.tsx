'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Home } from 'lucide-react';
import { cn } from '@/lib/utils';

const LINKS = [
  { href: '#features', label: 'Features' },
  { href: '#how-it-works', label: 'How It Works' },
  { href: '#pricing', label: 'Pricing' },
  { href: '#demo', label: 'Demo' },
];

/** Sticky nav: translucent, gains a bottom border once the page scrolls. */
export function LandingNav() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className={cn('fixed inset-x-0 top-0 z-40 transition', scrolled ? 'border-b border-white/10 bg-ink-950/80 backdrop-blur-md' : 'border-b border-transparent')}>
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-crimson text-white"><Home className="h-4 w-4" /></span>
          <span className="text-[15px] font-bold text-white">Call<span className="text-crimson-bright">Flow</span> AI</span>
        </Link>
        <div className="hidden items-center gap-8 md:flex">
          {LINKS.map(link => <a key={link.href} href={link.href} className="text-sm text-gray-400 transition hover:text-white">{link.label}</a>)}
        </div>
        <div className="flex items-center gap-3">
          <Link href="/login" className="hidden text-sm text-gray-300 hover:text-white sm:block">Sign in</Link>
          <Link href="/signup" className="inline-flex items-center gap-1.5 rounded-field bg-primary-gradient px-4 py-2 text-sm font-semibold text-white shadow-glow-sm transition hover:brightness-110">
            Get Started <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </nav>
    </header>
  );
}
