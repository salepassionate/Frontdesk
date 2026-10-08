import type { LucideIcon } from 'lucide-react';

/** Centered card layout used by the client portal and admin sign-in pages (APP_SPEC B3–B4). */
export function CenteredAuth({ icon: Icon, title, subtitle, children }: {
  icon: LucideIcon; title: string; subtitle: string; children: React.ReactNode;
}) {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-ink-950 p-6">
      <div className="pointer-events-none absolute left-1/2 top-1/3 h-96 w-96 -translate-x-1/2 rounded-full bg-crimson/10 blur-[100px]" />
      <div className="relative w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-crimson text-white shadow-glow"><Icon className="h-6 w-6" /></span>
          <h1 className="mt-5 text-2xl font-bold text-white">{title}</h1>
          <p className="mt-1 text-sm text-muted">{subtitle}</p>
        </div>
        <div className="rounded-card border border-ink-700 bg-ink-800 p-7 shadow-2xl">{children}</div>
      </div>
    </main>
  );
}
