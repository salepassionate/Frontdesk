'use client';

import { ResultsView } from '@/components/dashboard/results/ResultsView';
import { AnalyticsView } from '@/components/dashboard/analytics/AnalyticsView';
import { TabbedHub } from './TabbedHub';

export function InsightsHub() {
  return <TabbedHub tabs={[
    { id: 'results', label: 'Results', content: <ResultsView /> },
    { id: 'analytics', label: 'Analytics', content: <AnalyticsView /> },
  ]} />;
}
