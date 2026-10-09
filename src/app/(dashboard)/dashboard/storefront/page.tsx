import { Suspense } from 'react';
import { StorefrontView } from '@/components/dashboard/storefront/StorefrontView';

export default function StorefrontPage() {
  return <Suspense><StorefrontView /></Suspense>;
}
