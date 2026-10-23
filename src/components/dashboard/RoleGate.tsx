'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Lock } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/Feedback';
import { ROLE_LABELS } from '@/constants';
import { canOpen } from './nav';
import { useDashboard } from './DashboardContext';

/** Staff opening a page their role can't use (a bookmark, a typed URL). The API refuses too. */
export function RoleGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { business } = useDashboard();
  if (!business || canOpen(pathname, business.role)) return <>{children}</>;
  return (
    <Card>
      <EmptyState icon={Lock} title="Not available for your role"
        description={`You're signed in as ${ROLE_LABELS[business.role].toLowerCase()} of ${business.name}. Ask the shop owner if you need this page.`}
        action={<Link href="/dashboard" className="rounded-field border border-ink-600 px-3 py-1.5 text-xs text-gray-200 hover:border-ink-500">Back to Overview</Link>} />
    </Card>
  );
}
