'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';

export type AppointmentStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

export type Appointment = {
  id: string; customer_name: string; customer_email: string; customer_phone: string; service_name: string;
  interest: string; budget: string; notes: string; scheduled_at: string; duration_minutes: number;
  status: AppointmentStatus; payment_status: 'unpaid' | 'cash' | 'paid'; payment_method: string; amount_paid: number;
  source: string; created_at: string; service_price: number | null; service_price_type: string | null;
};

export type AppointmentAction =
  | { action: 'status'; status: AppointmentStatus }
  | { action: 'reschedule'; scheduledAt: string }
  | { action: 'cash'; amount: number };

const REFRESH_MS = 15_000;

/**
 * The business's appointments, refreshed every 15s ("updates in real time"),
 * plus `act` for dashboard actions. After an action the layout is refreshed so
 * the notification badge picks up the new notification.
 */
export function useAppointments() {
  const toast = useToast();
  const router = useRouter();
  const [data, setData] = useState<{ appointments: Appointment[]; timezone: string; currency: string } | null>(null);

  const load = useCallback(async () => {
    try { setData(await api('/api/appointments')); }
    catch (issue) { toast.error(errorMessage(issue)); }
  }, [toast]);

  useEffect(() => {
    void load();
    const timer = setInterval(() => { if (document.visibilityState === 'visible') void load(); }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);

  const act = useCallback(async (appointment: Appointment, body: AppointmentAction, success: string) => {
    try {
      const { emailed } = await api<{ emailed: string[] }>(`/api/appointments/${appointment.id}`, { method: 'PATCH', body });
      toast.success(success, emailed.includes(appointment.customer_email) ? `Email sent to ${appointment.customer_email}` : undefined);
      await load();
      router.refresh();
      return true;
    } catch (issue) {
      toast.error(errorMessage(issue));
      return false;
    }
  }, [load, router, toast]);

  return { ...data, loading: !data, reload: load, act };
}
