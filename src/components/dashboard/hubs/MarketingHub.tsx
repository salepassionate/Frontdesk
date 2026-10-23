'use client';

import { PromotionsView } from '@/components/dashboard/promotions/PromotionsView';
import { CampaignsView } from '@/components/dashboard/campaigns/CampaignsView';
import { TabbedHub } from './TabbedHub';

export function MarketingHub() {
  return <TabbedHub tabs={[
    { id: 'promotions', label: 'Promotions', content: <PromotionsView /> },
    { id: 'campaigns', label: 'Campaigns', content: <CampaignsView /> },
  ]} />;
}
