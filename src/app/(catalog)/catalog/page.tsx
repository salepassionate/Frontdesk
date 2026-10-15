import type { Metadata } from 'next';
import { MarketplaceView } from '@/components/public/MarketplaceView';
import { APP_NAME } from '@/constants';

export const metadata: Metadata = { title: `Explore Services & Products — ${APP_NAME}` };

export default function MarketplacePage() {
  return <MarketplaceView />;
}
