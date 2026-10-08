'use client';

import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { bookingError, validateBusiness, validateService, type Appointment, type Business, type Service, type Workspace } from '@/lib/booking';
import { createDemo, demoStorageKey } from '@/lib/demo';
import { ApiError, api } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { appointmentSchema, businessSchema, serviceSchema, workspaceSchema } from '@/validations';

type BusinessContext = {
  demo: boolean; workspace: Workspace | null; loading: boolean; error: string; busy: boolean;
  refresh: () => Promise<void>; resetDemo: () => void; signOut: () => Promise<void>;
  saveBusiness: (business: Business) => Promise<void>;
  saveService: (service: Service) => Promise<void>;
  book: (appointment: Appointment) => Promise<void>;
  changeStatus: (appointment: Appointment, status: 'completed' | 'cancelled') => Promise<void>;
};
const Context = createContext<BusinessContext | null>(null);

async function loadWorkspace(): Promise<Workspace | null> {
  const { workspace } = await api<{ workspace: unknown }>('/api/workspace');
  return workspace ? workspaceSchema.parse(workspace) : null;
}

export default function BusinessProvider({ demo, children }: { demo: boolean; children: React.ReactNode }) {
  const router = useRouter();
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const writing = useRef(false);
  const generation = useRef(0);
  const writeGeneration = useRef(0);

  useEffect(() => {
    let active = true;
    const version = ++generation.current;
    const initialize = async () => {
      try {
        if (demo) {
          const saved = sessionStorage.getItem(demoStorageKey);
          const next = saved ? workspaceSchema.parse(JSON.parse(saved)) : createDemo();
          if (active) setWorkspace(next);
        } else {
          const next = await loadWorkspace();
          if (active && version === generation.current) setWorkspace(next);
        }
      } catch (issue) {
        if (issue instanceof ApiError && issue.status === 401) { router.replace('/login'); return; }
        if (active) setError(demo ? 'The local demo could not be loaded. Reset the demo or enable browser storage.' : errorMessage(issue));
      } finally { if (active) setLoading(false); }
    };
    void initialize();
    return () => { active = false; generation.current = version + 1; };
  }, [demo, router]);

  function persist(next: Workspace) {
    if (!demo && writeGeneration.current !== generation.current) throw new Error('Your session changed. Sign in again to reload the workspace.');
    if (demo) sessionStorage.setItem(demoStorageKey, JSON.stringify(next));
    setWorkspace(next);
  }

  async function write(operation: () => Promise<void>) {
    if (writing.current) throw new Error('A save is already in progress.');
    writing.current = true;
    writeGeneration.current = generation.current;
    setBusy(true);
    try { await operation(); }
    finally { writing.current = false; setBusy(false); }
  }

  async function refresh() {
    if (demo) return;
    const version = generation.current;
    setLoading(true);
    setError('');
    try {
      const next = await loadWorkspace();
      if (version === generation.current) setWorkspace(next);
    } catch (issue) {
      if (issue instanceof ApiError && issue.status === 401) { router.replace('/login'); return; }
      setError(errorMessage(issue));
    } finally { setLoading(false); }
  }

  async function saveBusiness(business: Business) {
    const issue = validateBusiness(business);
    if (issue) throw new Error(issue);
    await write(async () => {
      let saved = business;
      if (!demo) {
        const data = await api<{ business: unknown }>('/api/business', { method: workspace ? 'PUT' : 'POST', body: business });
        saved = businessSchema.parse(data.business);
      }
      persist({ business: saved, services: workspace?.services ?? [], appointments: workspace?.appointments ?? [] });
    });
  }

  async function saveService(service: Service) {
    if (!workspace || service.business_id !== workspace.business.id) throw new Error('Business not available.');
    const issue = validateService(service);
    if (issue) throw new Error(issue);
    await write(async () => {
      let saved = service;
      const exists = workspace.services.some(item => item.id === service.id);
      if (!demo) {
        const data = exists
          ? await api<{ service: unknown }>(`/api/services/${service.id}`, { method: 'PUT', body: service })
          : await api<{ service: unknown }>('/api/services', { method: 'POST', body: service });
        saved = serviceSchema.parse(data.service);
      }
      persist({ ...workspace, services: exists ? workspace.services.map(item => item.id === saved.id ? saved : item) : [...workspace.services, saved] });
    });
  }

  async function book(appointment: Appointment) {
    if (!workspace) throw new Error('Business not available.');
    const issue = bookingError(workspace, appointment);
    if (issue) throw new Error(issue);
    await write(async () => {
      let saved = appointment;
      if (!demo) {
        const data = await api<{ appointment: unknown }>('/api/appointments', { method: 'POST', body: appointment });
        saved = appointmentSchema.parse(data.appointment);
      }
      persist({ ...workspace, appointments: [...workspace.appointments, saved] });
    });
  }

  async function changeStatus(appointment: Appointment, status: 'completed' | 'cancelled') {
    if (!workspace || appointment.business_id !== workspace.business.id || appointment.status !== 'scheduled') throw new Error('Only scheduled appointments can be changed.');
    if (status === 'completed' && Date.parse(appointment.ends_at) > Date.now()) throw new Error('This appointment has not ended yet.');
    await write(async () => {
      let saved: Appointment = { ...appointment, status };
      if (!demo) {
        const data = await api<{ appointment: unknown }>(`/api/appointments/${appointment.id}`, { method: 'PATCH', body: { status } });
        saved = appointmentSchema.parse(data.appointment);
      }
      persist({ ...workspace, appointments: workspace.appointments.map(item => item.id === saved.id ? saved : item) });
    });
  }

  function resetDemo() {
    if (!demo) return;
    try { persist(createDemo()); setError(''); }
    catch { setError('Browser storage is unavailable. Enable it to use the demo.'); }
  }

  async function signOut() {
    await api('/api/auth/logout', { method: 'POST' });
    generation.current++;
    setWorkspace(null);
    router.replace('/login');
  }

  return <Context.Provider value={{ demo, workspace, loading, error, busy, refresh, resetDemo, signOut, saveBusiness, saveService, book, changeStatus }}>{children}</Context.Provider>;
}

export function useBusiness() {
  const context = useContext(Context);
  if (!context) throw new Error('BusinessProvider is required.');
  return context;
}
