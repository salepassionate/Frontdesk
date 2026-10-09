import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PublicSite } from '@/components/website/PublicSite';
import { publishedSite } from '@/lib/website-server';
import { termsFor } from '@/constants';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ slug: string }> };

// Tenant website built in Website Builder (APP_SPEC A2). The browser tab
// title is the hero headline, as in the video.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const site = await publishedSite((await params).slug);
  return site ? { title: site.content.hero.headline, description: site.content.description } : { title: 'Site not found' };
}

export default async function SitePage({ params }: Props) {
  const site = await publishedSite((await params).slug);
  if (!site) notFound();
  return (
    <>
      <style>{'html,body{background:#fff}'}</style>
      <PublicSite businessId={site.business_id} agentId={site.agent_id} template={site.template} primary={site.primary_color}
        secondary={site.secondary_color} font={site.font} content={site.content} businessName={site.business_name}
        bookLabel={`Book ${termsFor(site.industry_id).appointment}`} />
    </>
  );
}
