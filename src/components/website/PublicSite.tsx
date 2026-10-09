'use client';

import { useState } from 'react';
import { VoiceWidget } from '@/components/voice/VoiceWidget';
import { SiteRenderer, type SiteProps } from './SiteRenderer';

/** A published /sites/{slug} page: the site plus its AI widget; "Book…" opens the widget's Book tab. */
export function PublicSite({ businessId, agentId, ...site }: Omit<SiteProps, 'onBook' | 'preview'> & { businessId: string; agentId: string | null }) {
  const [signal, setSignal] = useState(0);
  return (
    <>
      <SiteRenderer {...site} onBook={() => setSignal(value => value + 1)} />
      <VoiceWidget businessId={businessId} agentId={agentId} source="website" color={site.primary}
        openSignal={signal} openTab="book" />
    </>
  );
}
