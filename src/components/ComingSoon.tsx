import { Hammer } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/Feedback';

/**
 * Placeholder for pages whose content lands in a later clone phase
 * (docs/CLONE_SPEC.md §9). The surrounding layout/navigation is already final.
 */
export function ComingSoon({ phase, what, light = false }: { phase: number; what: string; light?: boolean }) {
  const body = (
    <EmptyState icon={Hammer} tint="brand" title={`Coming in Phase ${phase}`}
      description={`${what} — see docs/APP_SPEC.md for the full design.`} />
  );
  if (light) return <div className="flex min-h-screen items-center justify-center bg-[#fdf0ef] text-gray-900">{body}</div>;
  return <Card>{body}</Card>;
}
