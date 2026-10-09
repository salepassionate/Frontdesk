'use client';

import { useEffect, useState } from 'react';
import { VoiceWidget, type WidgetPosition, type WidgetTheme } from './VoiceWidget';

/**
 * The voice widget inside the /api/widget-script iframe: tells the host page
 * to resize the iframe when it opens or closes, listens for
 * window.CallFlow.open(), and counts impressions / interactions.
 */
export function EmbeddedWidget({ businessId, widgetId, agentId, greeting, color, theme, position }: {
  businessId: string; widgetId: string | null; agentId: string | null; greeting?: string; color?: string;
  theme: WidgetTheme; position: WidgetPosition;
}) {
  const [signal, setSignal] = useState(0);
  const [tab, setTab] = useState<'call' | 'book'>('call');

  useEffect(() => {
    if (widgetId) void fetch('/api/public/widget/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ widgetId, kind: 'impression' }) });
    const onMessage = (event: MessageEvent) => {
      if (event.source !== window.parent || event.data?.type !== 'callflow:open') return;
      setTab(event.data.tab === 'book' ? 'book' : 'call');
      setSignal(value => value + 1);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [widgetId]);

  function onOpenChange(open: boolean) {
    // Only the iframe size is shared with the host page — no visitor data.
    window.parent.postMessage({ type: 'callflow:resize', open }, '*');
    if (open && widgetId) void fetch('/api/public/widget/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ widgetId, kind: 'interaction' }) });
  }

  return (
    <VoiceWidget businessId={businessId} agentId={agentId} greeting={greeting} color={color} theme={theme} position={position}
      source="widget" openSignal={signal} openTab={tab} onOpenChange={onOpenChange} />
  );
}
