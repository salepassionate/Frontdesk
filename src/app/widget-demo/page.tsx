import type { Metadata } from 'next';
import { DemoSite } from './DemoSite';

export const metadata: Metadata = { title: 'Widget demo — a sample business website' };

type Props = { searchParams: Promise<{ w?: string }> };

/**
 * A stand-in "customer website" for trying the embed code: it loads
 * /api/widget-script exactly like a real site would (Widget › demo website).
 */
export default async function WidgetDemoPage({ searchParams }: Props) {
  const { w } = await searchParams;
  return <DemoSite widgetId={w && /^[0-9a-f-]{36}$/i.test(w) ? w : null} />;
}
