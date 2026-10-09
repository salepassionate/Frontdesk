'use client';

import { useEffect, useState } from 'react';
import { Phone } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { VoiceWidget } from '@/components/voice/VoiceWidget';

// Landing page live demo: a floating widget for NEXT_PUBLIC_DEMO_BUSINESS_ID
// (docs/APP_SPEC.md A1). "Launch Demo Widget" opens it.
const DEMO_BUSINESS_ID = process.env.NEXT_PUBLIC_DEMO_BUSINESS_ID ?? '';
const OPEN_EVENT = 'callflow:open-demo';

export function DemoButton() {
  const toast = useToast();
  return (
    <button type="button"
      onClick={() => DEMO_BUSINESS_ID
        ? window.dispatchEvent(new Event(OPEN_EVENT))
        : toast.error('Demo widget not configured', 'Set NEXT_PUBLIC_DEMO_BUSINESS_ID to a business id.')}
      className="inline-flex items-center gap-2 rounded-field bg-primary-gradient px-5 py-3 text-sm font-semibold text-white shadow-glow transition hover:brightness-110">
      <Phone className="h-4 w-4" /> Launch Demo Widget
    </button>
  );
}

export function DemoWidget() {
  const [signal, setSignal] = useState(0);
  useEffect(() => {
    const open = () => setSignal(value => value + 1);
    window.addEventListener(OPEN_EVENT, open);
    return () => window.removeEventListener(OPEN_EVENT, open);
  }, []);
  if (!DEMO_BUSINESS_ID) return null;
  return <VoiceWidget businessId={DEMO_BUSINESS_ID} source="demo" openSignal={signal} />;
}
