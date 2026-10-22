// Shop setup progress (GET /api/setup), shared by the setup wizard and the Overview card.

export type SetupChecklist = {
  profile: boolean; products: number; sized: number; agent: boolean; orders: boolean; bot: boolean; owner: boolean;
};
export type SetupState = { template: string; completed_at: string | null; checklist: SetupChecklist; industry_id: string };

/** Checklist rows shared by the Done step and the Overview's setup card. */
export function checklistItems(checklist: SetupChecklist) {
  return [
    { done: checklist.profile, label: 'Shop profile: name, phone and address', step: 1, href: '/dashboard/settings' },
    { done: checklist.agent, label: 'AI salesperson is active', step: 2, href: '/dashboard/agents' },
    { done: checklist.products > 0, label: checklist.products ? `${checklist.products} product${checklist.products === 1 ? '' : 's'} in your Catalog` : 'Add your products', step: 3, href: '/dashboard/catalog' },
    { done: checklist.sized > 0, label: checklist.products ? `${checklist.sized} of ${checklist.products} products have sizes & prices` : 'Products have sizes & prices', step: 3, href: '/dashboard/catalog' },
    { done: checklist.orders, label: 'Payment instructions for buyers', step: 4, href: '/dashboard/settings' },
    { done: checklist.bot, label: 'Telegram bot connected', step: 5, href: '/dashboard/settings' },
    { done: checklist.owner, label: 'Your Telegram linked for order alerts', step: 5, href: '/dashboard/settings' },
  ];
}
