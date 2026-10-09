'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

export type Slot = { time: string; start: string; end: string };

/** Free slots for a business/date/service from /api/public/availability. */
export function useSlots(businessId: string, date: string | null, serviceId?: string | null) {
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!date) { setSlots(null); return; }
    let active = true;
    setLoading(true);
    const params = new URLSearchParams({ businessId, date });
    if (serviceId) params.set('serviceId', serviceId);
    api<{ slots: Slot[] }>(`/api/public/availability?${params}`)
      .then(result => { if (active) setSlots(result.slots); })
      .catch(() => { if (active) setSlots([]); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [businessId, date, serviceId]);
  return { slots, loading };
}

export function formatSlotTime(time: string) {
  const [hours, minutes] = time.split(':').map(Number);
  const suffix = hours >= 12 ? 'PM' : 'AM';
  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${suffix}`;
}
