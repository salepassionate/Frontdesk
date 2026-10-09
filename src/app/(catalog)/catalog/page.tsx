import type { Metadata } from 'next';
import { MarketplaceView } from '@/components/public/MarketplaceView';

export const metadata: Metadata = { title: 'Explore Services & Products — CallFlow AI' };

export default function MarketplacePage() {
  return <MarketplaceView />;
}
