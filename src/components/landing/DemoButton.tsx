'use client';

import { Phone } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';

// The live demo widget (NEXT_PUBLIC_DEMO_BUSINESS_ID) arrives with the voice
// widget in Phase 3; until then the button explains that.
export function DemoButton() {
  const toast = useToast();
  return (
    <button type="button"
      onClick={() => toast.success('Demo widget coming soon', 'The live voice widget is built in Phase 3.')}
      className="inline-flex items-center gap-2 rounded-field bg-primary-gradient px-5 py-3 text-sm font-semibold text-white shadow-glow transition hover:brightness-110">
      <Phone className="h-4 w-4" /> Launch Demo Widget
    </button>
  );
}
