import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-ink-950 text-center">
      <span className="label-caps text-crimson-bright">404</span>
      <h1 className="font-display text-5xl text-white">Page not found</h1>
      <Link href="/" className="rounded-field bg-primary-gradient px-4 py-2 text-sm font-semibold text-white">Back home</Link>
    </main>
  );
}
