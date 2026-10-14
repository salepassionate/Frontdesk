import { Suspense } from 'react';
import { ImportView } from '@/components/dashboard/import/ImportView';
import { PageSkeleton } from '@/components/ui/Feedback';

// ImportView reads ?url=&error= (sent by sign-up), so it needs a Suspense boundary.
export default function ImportPage() {
  return <Suspense fallback={<PageSkeleton />}><ImportView /></Suspense>;
}
