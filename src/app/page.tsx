import Link from 'next/link';
import { ComingSoon } from '@/components/ComingSoon';

// Marketing landing page arrives in Phase 1 (docs/APP_SPEC.md A1).
export default function LandingPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-ink-950 p-6">
      <div className="w-full max-w-xl"><ComingSoon phase={1} what="Marketing landing page" /></div>
      <div className="flex gap-3 text-sm">
        <Link href="/login" className="rounded-field bg-primary-gradient px-4 py-2 font-semibold text-white">Sign in</Link>
        <Link href="/signup" className="rounded-field border border-ink-600 px-4 py-2 text-gray-200">Get Started</Link>
      </div>
    </main>
  );
}
