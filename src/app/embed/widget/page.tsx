import { EmbeddedWidget } from '@/components/voice/EmbeddedWidget';
import { publicWidget } from '@/lib/widgets';

export const dynamic = 'force-dynamic';

type Props = { searchParams: Promise<Record<string, string | undefined>> };

/**
 * Runs inside the iframe added by /api/widget-script. A widget id loads the
 * saved settings; otherwise the script tag's data attributes are used.
 */
export default async function EmbedWidgetPage({ searchParams }: Props) {
  const params = await searchParams;
  const saved = params.w ? await publicWidget(params.w) : null;
  if (params.w && !saved) return <TransparentPage />;
  const businessId = saved?.business_id ?? params.b ?? '';
  if (!/^[0-9a-f-]{36}$/i.test(businessId)) return <TransparentPage />;
  const color = saved?.color ?? (/^#[0-9a-f]{6}$/i.test(params.c ?? '') ? params.c! : undefined);
  return (
    <TransparentPage>
      <EmbeddedWidget businessId={businessId} widgetId={saved?.id ?? null}
        agentId={saved ? saved.agent_id : /^[0-9a-f-]{36}$/i.test(params.a ?? '') ? params.a! : null}
        greeting={saved?.greeting || undefined} color={color}
        theme={saved?.theme ?? (params.t === 'light' ? 'light' : 'dark')}
        position={(saved?.position ?? params.p) === 'bottom-left' ? 'bottom-left' : 'bottom-right'} />
    </TransparentPage>
  );
}

function TransparentPage({ children }: { children?: React.ReactNode }) {
  return (
    <>
      {/* The host page shows through the iframe around the widget. */}
      <style>{'html,body{background:transparent!important;overflow:hidden}'}</style>
      {children}
    </>
  );
}
