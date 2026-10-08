'use client';

import { useDeferredValue, useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';
import { ArrowDownLeft, ArrowRight, AudioLines, Bot, CalendarDays, Check, ChevronLeft, ChevronRight, Clock3, LayoutDashboard, LogOut, Pencil, PhoneCall, Plus, RefreshCw, Scissors, Search, Settings2, ShieldCheck, Users, X } from 'lucide-react';
import BusinessProvider, { useBusiness } from '@/providers/BusinessProvider';
import BusinessSettings from './BusinessSettings';
import { CallsAndMessages, ReceptionistSettings } from './ReceptionistViews';
import { localParts, weekdays, type Appointment, type Service } from '@/lib/booking';
import { errorMessage } from '@/lib/errors';

type View = 'overview' | 'appointments' | 'services' | 'customers' | 'calls' | 'receptionist' | 'settings';
const navigation = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'appointments', label: 'Appointments', icon: CalendarDays },
  { id: 'services', label: 'Services', icon: Scissors },
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'calls', label: 'Calls & messages', icon: PhoneCall },
  { id: 'receptionist', label: 'AI receptionist', icon: Bot },
  { id: 'settings', label: 'Business settings', icon: Settings2 },
] as const;
// Views without the "New appointment / Add service" heading button.
const formViews: View[] = ['settings', 'receptionist', 'calls'];

function initials(name: string) { return name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase(); }
function money(value: number, currency: string) { return new Intl.NumberFormat('en', { style: 'currency', currency, maximumFractionDigits: 2 }).format(value); }

function Modal({ title, children, close, busy }: { title: string; children: React.ReactNode; close: () => void; busy: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return <dialog ref={dialog} className="modal" aria-labelledby="modal-title" onCancel={event => { event.preventDefault(); if (!busy) close(); }}>
    <div className="modal-heading"><h2 id="modal-title">{title}</h2><button type="button" className="icon-button" title="Close dialog" aria-label="Close dialog" onClick={close} disabled={busy}><X size={20} /></button></div>
    {children}
  </dialog>;
}

function BookingForm({ done }: { done: () => void }) {
  const { workspace, book, busy } = useBusiness();
  const [error, setError] = useState('');
  const [serviceId, setServiceId] = useState(workspace?.services.find(service => service.active)?.id ?? '');
  if (!workspace) return null;
  const service = workspace.services.find(item => item.id === serviceId);
  const { business } = workspace;
  const today = localParts(new Date().toISOString(), business.timezone).date;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('');
    if (!service) { setError('Choose an active service.'); return; }
    const fields = new FormData(event.currentTarget);
    try {
      const local = `${fields.get('date')}T${fields.get('time')}:00`;
      const starts = fromZonedTime(local, business.timezone);
      if (!Number.isFinite(starts.getTime()) || formatInTimeZone(starts, business.timezone, "yyyy-MM-dd'T'HH:mm:ss") !== local) throw new Error('This local time does not exist because of a daylight-saving change. Choose another time.');
      await book({
        id: crypto.randomUUID(), business_id: business.id, service_id: service.id,
        customer_name: String(fields.get('customer_name')).trim(), customer_phone: String(fields.get('customer_phone')).trim(),
        starts_at: starts.toISOString(), ends_at: new Date(starts.getTime() + service.duration_minutes * 60000).toISOString(),
        status: 'scheduled', notes: String(fields.get('notes') ?? '').trim(),
      });
      done();
    } catch (issue) { setError(errorMessage(issue)); }
  }
  return <form onSubmit={submit} className="dialog-form">
    <label>Service<select value={serviceId} onChange={event => setServiceId(event.target.value)} required><option value="" disabled>Select service</option>{workspace.services.filter(item => item.active).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
    {service && <div className="service-summary"><span><Clock3 size={15} />{service.duration_minutes} minutes</span><strong>{money(service.price, business.currency)}</strong></div>}
    <div className="form-grid"><label>Customer name<input name="customer_name" required minLength={2} maxLength={80} autoComplete="off" /></label><label>Customer phone<input name="customer_phone" type="tel" required minLength={6} maxLength={40} placeholder="+251..." autoComplete="off" /></label><label>Date<input name="date" type="date" required min={today} defaultValue={today} /></label><label>Time<input name="time" type="time" required defaultValue="09:00" step={60} /></label></div>
    <p className="field-note">{business.timezone.replaceAll('_', ' ')} time. A daylight-saving clock overlap uses the timezone library&apos;s default occurrence.</p>
    <label>Notes <span className="muted">(optional)</span><textarea name="notes" rows={3} maxLength={500} /></label>
    {error && <p className="error-message" role="alert">{error}</p>}
    <div className="form-actions"><button className="primary" disabled={busy || !service}><CalendarDays size={16} />{busy ? 'Saving...' : 'Book appointment'}</button></div>
  </form>;
}

function ServiceForm({ service, done }: { service?: Service; done: () => void }) {
  const { workspace, saveService, busy } = useBusiness();
  const [error, setError] = useState('');
  if (!workspace) return null;
  const businessId = workspace.business.id;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('');
    const fields = new FormData(event.currentTarget);
    try {
      await saveService({ id: service?.id ?? crypto.randomUUID(), business_id: businessId, name: String(fields.get('name')).trim(), duration_minutes: Number(fields.get('duration')), price: Number(fields.get('price')), active: fields.get('active') === 'on' });
      done();
    } catch (issue) { setError(errorMessage(issue)); }
  }
  return <form className="dialog-form" onSubmit={submit}>
    <label>Service name<input name="name" required minLength={2} maxLength={80} defaultValue={service?.name} /></label>
    <div className="form-grid"><label>Duration (minutes)<input name="duration" type="number" required min={5} max={480} step={1} defaultValue={service?.duration_minutes ?? 30} /></label><label>Price ({workspace.business.currency})<input name="price" type="number" required min={0} max={1000000} step="0.01" defaultValue={service?.price ?? 0} /></label></div>
    <label className="check-label"><input name="active" type="checkbox" defaultChecked={service?.active ?? true} />Available for new bookings</label>
    <p className="field-note">Changes apply to new bookings. Existing appointments keep their booked duration.</p>
    {error && <p className="error-message" role="alert">{error}</p>}
    <div className="form-actions"><button className="primary" disabled={busy}><Check size={16} />{busy ? 'Saving...' : 'Save service'}</button></div>
  </form>;
}

function AppointmentDetails({ appointment, done }: { appointment: Appointment; done: (message: string) => void }) {
  const { workspace, changeStatus, busy } = useBusiness();
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState('');
  if (!workspace) return null;
  const service = workspace.services.find(item => item.id === appointment.service_id);
  async function change(status: 'completed' | 'cancelled') {
    setError('');
    try { await changeStatus(appointment, status); done(status === 'completed' ? 'Appointment completed.' : 'Appointment cancelled.'); }
    catch (issue) { setError(errorMessage(issue)); }
  }
  return <div className="appointment-detail">
    <div className="detail-person"><span className="avatar large">{initials(appointment.customer_name)}</span><div><h3>{appointment.customer_name}</h3><p className="muted">{appointment.customer_phone}</p></div></div>
    <dl><div><dt>Service</dt><dd>{service?.name ?? 'Unavailable service'}</dd></div><div><dt>Date</dt><dd>{formatInTimeZone(appointment.starts_at, workspace.business.timezone, 'EEE, dd MMM yyyy')}</dd></div><div><dt>Time</dt><dd>{formatInTimeZone(appointment.starts_at, workspace.business.timezone, 'HH:mm')} - {formatInTimeZone(appointment.ends_at, workspace.business.timezone, 'HH:mm XXX')}</dd></div><div><dt>Status</dt><dd><span className={`badge-status ${appointment.status}`}>{appointment.status}</span></dd></div></dl>
    {appointment.notes && <div className="detail-notes"><span className="eyebrow">NOTES</span><p>{appointment.notes}</p></div>}
    {error && <p className="error-message" role="alert">{error}</p>}
    {appointment.status === 'scheduled' && <div className="detail-actions">
      {confirm ? <><p className="notice">Cancel this appointment? Its time slot will become available.</p><div className="form-actions"><button className="secondary" disabled={busy} onClick={() => setConfirm(false)}>Keep booking</button><button className="danger" disabled={busy} onClick={() => void change('cancelled')}>Confirm cancellation</button></div></> : <><button className="text-button danger-text" disabled={busy} onClick={() => setConfirm(true)}>Cancel appointment</button><button className="primary" disabled={busy || Date.parse(appointment.ends_at) > Date.now()} title="Available after the appointment ends" onClick={() => void change('completed')}><Check size={16} />Mark complete</button></>}
    </div>}
  </div>;
}

function Dashboard() {
  const { demo, workspace, loading, error, busy, refresh, resetDemo, signOut } = useBusiness();
  const [view, setView] = useState<View>('overview');
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search.trim().toLowerCase());
  const [date, setDate] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(0);
  const [modal, setModal] = useState<'booking' | 'service' | 'reset' | null>(null);
  const [editingService, setEditingService] = useState<Service>();
  const [selected, setSelected] = useState<Appointment>();
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const timer = setInterval(() => setNow(new Date()), 60000); return () => clearInterval(timer); }, []);
  useEffect(() => {
    function syncView() {
      const target = location.hash.slice(1);
      if (navigation.some(item => item.id === target)) setView(target as View);
    }
    syncView();
    window.addEventListener('hashchange', syncView);
    return () => window.removeEventListener('hashchange', syncView);
  }, []);

  function navigate(target: View) { setView(target); setSearch(''); setDate(''); setStatus('all'); setPage(0); location.hash = target; }
  function saved(message: string) { setModal(null); setSelected(undefined); setEditingService(undefined); setNotice(message); setActionError(''); }
  function close() { setModal(null); setSelected(undefined); setEditingService(undefined); }
  const business = workspace?.business;
  const today = business ? localParts(now.toISOString(), business.timezone).date : '';
  const appointments = workspace?.appointments ?? [];
  const services = workspace?.services ?? [];
  const todayAppointments = appointments.filter(appointment => business && localParts(appointment.starts_at, business.timezone).date === today).sort((first, second) => first.starts_at.localeCompare(second.starts_at));
  const scheduled = appointments.filter(appointment => appointment.status === 'scheduled' && Date.parse(appointment.starts_at) >= now.getTime());
  const customers = Array.from(new Set(appointments.map(appointment => appointment.customer_phone))).map(phone => {
    const records = appointments.filter(appointment => appointment.customer_phone === phone).sort((first, second) => second.starts_at.localeCompare(first.starts_at));
    return { phone, name: records[0].customer_name, count: records.length, latest: records[0].starts_at };
  });
  const filteredCustomers = customers.filter(customer => `${customer.name} ${customer.phone}`.toLowerCase().includes(deferredSearch));
  const filtered = appointments.filter(appointment => {
    const service = services.find(item => item.id === appointment.service_id);
    return `${appointment.customer_name} ${appointment.customer_phone} ${service?.name ?? ''}`.toLowerCase().includes(deferredSearch)
      && (status === 'all' || appointment.status === status)
      && (!date || (business && localParts(appointment.starts_at, business.timezone).date === date));
  }).sort((first, second) => first.starts_at.localeCompare(second.starts_at));
  const totalRows = view === 'customers' ? filteredCustomers.length : filtered.length;
  const currentPage = Math.min(page, Math.max(0, Math.ceil(totalRows / 10) - 1));
  const activeServices = services.filter(service => service.active);
  const currentHours = business?.opening_hours[localParts(now.toISOString(), business.timezone).day];
  const currentTime = business ? localParts(now.toISOString(), business.timezone).time : '';
  const openNow = currentHours && !currentHours.closed && currentTime >= currentHours.open && currentTime < currentHours.close;
  const week = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(`${today || '2026-01-01'}T12:00:00Z`);
    day.setUTCDate(day.getUTCDate() + index);
    const dayKey = day.toISOString().slice(0, 10);
    return { label: weekdays[day.getUTCDay()].slice(0, 3), count: appointments.filter(appointment => business && appointment.status !== 'cancelled' && localParts(appointment.starts_at, business.timezone).date === dayKey).length };
  });

  function appointmentTable(rows: Appointment[], overview = false) {
    return rows.length ? <div className="table-wrap"><table className="appointment-table"><thead><tr><th>Customer</th><th>Service</th><th>{overview ? 'Time' : 'Date & time'}</th><th>Status</th><th><span className="sr-only">Details</span></th></tr></thead><tbody>{rows.map((appointment, index) => <tr key={appointment.id}>
      <td><div className="person-cell"><span className={`avatar tint-${index % 4}`}>{initials(appointment.customer_name)}</span><div><strong>{appointment.customer_name}</strong><span>{appointment.customer_phone}</span></div></div></td>
      <td data-label="Service">{services.find(service => service.id === appointment.service_id)?.name ?? 'Unavailable service'}</td>
      <td data-label="Time"><span className="time-label">{business && formatInTimeZone(appointment.starts_at, business.timezone, overview ? 'HH:mm' : 'dd MMM, HH:mm')}</span><span className="cell-secondary">{Math.round((Date.parse(appointment.ends_at) - Date.parse(appointment.starts_at)) / 60000)} min</span></td>
      <td><span className={`badge-status ${appointment.status}`}><span />{appointment.status}</span>{appointment.source === 'ai' && <span className="badge-status ai-badge" title="Booked by the AI receptionist">AI</span>}</td>
      <td><button className="icon-button" title={`View ${appointment.customer_name}'s appointment`} aria-label={`View ${appointment.customer_name}'s appointment`} onClick={() => setSelected(appointment)}><ArrowRight size={17} /></button></td>
    </tr>)}</tbody></table></div> : <div className="empty-state"><CalendarDays size={28} /><h3>{overview ? 'A little room in your day' : 'No appointments found'}</h3><p>{overview ? 'No bookings for today.' : 'Try another filter or add an appointment.'}</p><button className="secondary" disabled={!activeServices.length} onClick={() => setModal('booking')}><Plus size={15} />New appointment</button></div>;
  }

  function pagination() {
    return <div className="pagination"><span>{totalRows ? `${currentPage * 10 + 1}-${Math.min((currentPage + 1) * 10, totalRows)} of ${totalRows}` : '0 results'}</span><div><button className="icon-button" aria-label="Previous page" title="Previous page" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}><ChevronLeft size={17} /></button><button className="icon-button" aria-label="Next page" title="Next page" disabled={(currentPage + 1) * 10 >= totalRows} onClick={() => setPage(currentPage + 1)}><ChevronRight size={17} /></button></div></div>;
  }

  return <div className="app-shell">
    <a className="skip-link" href="#main-content">Skip to content</a>
    <aside className="sidebar">
      <Link className="brand" href={demo ? '/demo' : '/dashboard'}><span className="brand-icon"><AudioLines size={23} /></span>frontdesk<span className="brand-dot">.</span></Link>
      <div className="business-switch"><span className="business-monogram">{business ? initials(business.name) : 'FD'}</span><div><strong>{business?.name ?? 'Your business'}</strong><span>{demo ? 'Demo workspace' : 'Owner workspace'}</span></div></div>
      <span className="nav-label">WORKSPACE</span>
      <nav aria-label="Workspace navigation">{navigation.map(item => <button key={item.id} aria-label={item.label} className={view === item.id ? 'nav-item active' : 'nav-item'} aria-current={view === item.id ? 'page' : undefined} onClick={() => navigate(item.id)}><item.icon size={18} />{item.label}{item.id === 'appointments' && scheduled.length > 0 && <span className="nav-count" aria-hidden="true">{scheduled.length}</span>}</button>)}</nav>
      <div className="sidebar-bottom"><button className="voice-status" onClick={() => navigate('receptionist')}><AudioLines size={20} /><div><strong>AI receptionist</strong><span>{demo ? 'Not connected' : business?.ai_enabled ? 'On' : 'Off'}</span></div><span className={!demo && business?.ai_enabled ? 'online-dot' : 'offline-dot'} /></button><div className="sidebar-account"><span className="avatar">{demo ? 'DE' : 'OW'}</span><div><strong>{demo ? 'Demo owner' : 'Business owner'}</strong><span>{demo ? 'Fictional workspace' : 'Authenticated workspace'}</span></div>{demo ? <Link href="/login" className="icon-button" aria-label="Sign in to real workspace" title="Sign in to real workspace"><ArrowRight size={17} /></Link> : <button className="icon-button" aria-label="Sign out" title="Sign out" disabled={busy} onClick={() => void signOut().catch(issue => setActionError(errorMessage(issue)))}><LogOut size={17} /></button>}</div></div>
    </aside>
    <div className="workspace-main">
      <header className="topbar"><div className="breadcrumb">Workspace<ChevronRight size={13} /><strong>{navigation.find(item => item.id === view)?.label}</strong></div><div className="topbar-right"><span className="manual-status"><span />Manual bookings</span><span className="top-avatar">{business ? initials(business.name) : 'FD'}</span>{demo ? <Link href="/login" className="icon-button mobile-account" aria-label="Sign in to real workspace" title="Sign in to real workspace"><LogOut size={16} /></Link> : <button className="icon-button mobile-account" aria-label="Sign out" title="Sign out" disabled={busy} onClick={() => void signOut().catch(issue => setActionError(errorMessage(issue)))}><LogOut size={16} /></button>}</div></header>
      {demo && <div className="demo-banner"><span><span className="demo-tag">DEMO</span>Fictional data. Changes stay in this browser tab. No real bookings or calls.</span><button onClick={() => setModal('reset')} disabled={busy}><RefreshCw size={13} />Reset demo</button></div>}
      <main id="main-content" tabIndex={-1}>
        <div className="page-heading"><div><span className="eyebrow">{business?.name ?? 'YOUR BUSINESS'}</span><h1>{view === 'overview' ? 'Your day, at a glance.' : navigation.find(item => item.id === view)?.label}</h1><p className="muted">{business ? formatInTimeZone(now, business.timezone, 'EEEE, d MMMM yyyy') : 'Business workspace'}{business && <span className="date-separator">/</span>}{business?.timezone.replaceAll('_', ' ')}</p></div><div className="heading-actions">{!demo && workspace && <button className="icon-button" disabled={busy || loading} title="Refresh workspace" aria-label="Refresh workspace" onClick={() => void refresh()}><RefreshCw size={17} /></button>}{workspace && !formViews.includes(view) && <button className="primary" disabled={busy || (view !== 'services' && !activeServices.length)} title={!activeServices.length && view !== 'services' ? 'Add an active service first' : undefined} onClick={() => { setEditingService(undefined); setModal(view === 'services' ? 'service' : 'booking'); }}><Plus size={17} />{view === 'services' ? 'Add service' : 'New appointment'}</button>}</div></div>
        {notice && <div className="success-message toast" role="status"><Check size={16} />{notice}<button className="icon-button" aria-label="Dismiss notification" onClick={() => setNotice('')}><X size={15} /></button></div>}
        {actionError && <p className="error-message" role="alert">{actionError}</p>}
        {loading ? <div className="loading-state" role="status"><span className="loading-spinner" />Loading workspace...</div> : error ? <div className="error-message" role="alert"><p>{error}</p><button className="secondary" onClick={demo ? resetDemo : () => void refresh()}>{demo ? 'Reset demo' : 'Try again'}</button></div> : !workspace ? <BusinessSettings onSaved={saved} /> : <>
          {view === 'overview' && <>
            <section className="metrics" aria-label="Business summary"><div className="metric"><div><span>Today&apos;s appointments</span><CalendarDays size={18} /></div><strong>{todayAppointments.filter(appointment => appointment.status !== 'cancelled').length.toString().padStart(2, '0')}</strong><p><span className="metric-accent">{todayAppointments.filter(appointment => appointment.status === 'completed').length} completed</span> today</p></div><div className="metric"><div><span>Upcoming bookings</span><Clock3 size={18} /></div><strong>{scheduled.length.toString().padStart(2, '0')}</strong><p>Scheduled from now onwards</p></div><div className="metric"><div><span>Customers on record</span><Users size={18} /></div><strong>{customers.length.toString().padStart(2, '0')}</strong><p>Across all appointments</p></div></section>
            <div className="overview-grid"><section className="schedule-section"><div className="section-heading"><div><h2>Today&apos;s schedule</h2><p className="small-muted">{todayAppointments.length} appointments on the calendar</p></div><button className="text-button" onClick={() => navigate('appointments')}>View all<ArrowRight size={15} /></button></div>{appointmentTable(todayAppointments, true)}<div className="schedule-footer"><ShieldCheck size={14} /><span>{demo ? 'Demo records only' : 'Private to your business'}<span className="footer-dot">.</span>Times in {business?.timezone.replaceAll('_', ' ')}</span></div>
            <section className="week-section"><div className="section-heading"><div><h2>The week ahead</h2><p className="small-muted">Non-cancelled bookings, next 7 days</p></div><CalendarDays size={18} className="muted" /></div><div className="week-chart" aria-label="Bookings per day">{week.map((day, index) => <div className={`chart-column ${index === 0 ? 'today-column' : ''}`} key={index}><span className="chart-count">{day.count}</span><div className="chart-track"><div className="chart-bar" style={{ height: `${Math.max(3, day.count / Math.max(1, ...week.map(entry => entry.count)) * 100)}%` }} /></div><span>{day.label}</span></div>)}</div></section></section>
            <aside className="overview-aside">
              <section className={demo && business?.industry === 'salon' ? 'business-profile' : 'business-profile no-photo'}>
                {demo && business?.industry === 'salon' && <div className="studio-image" role="img" aria-label="Illustrative salon interior" />}
                <div className="profile-body"><span className="eyebrow">{demo ? 'FICTIONAL BUSINESS' : 'BUSINESS HOURS'}</span><h2>{business?.name}</h2><div className="open-status"><span className={openNow ? 'open-indicator' : 'closed-indicator'} />{openNow ? 'Open now' : 'Currently closed'}</div><div className="hours-summary"><Clock3 size={17} /><div><strong>{currentHours?.closed ? 'Closed today' : `${currentHours?.open} - ${currentHours?.close}`}</strong><span>Today&apos;s opening hours</span></div></div><button className="text-button" onClick={() => navigate('settings')}>Manage business<ArrowRight size={15} /></button></div>
              </section>
              <section className="service-glance"><div className="section-heading"><h2>Your services</h2><span className="count-label">{activeServices.length}</span></div>{activeServices.slice(0, 3).map(service => <div className="service-glance-row" key={service.id}><span className="service-icon"><Scissors size={16} /></span><div><strong>{service.name}</strong><span>{service.duration_minutes} min</span></div><span>{money(service.price, workspace.business.currency)}</span></div>)}<button className="text-button" onClick={() => navigate('services')}>All services<ArrowRight size={15} /></button></section>
            </aside></div>
          </>}
          {view === 'appointments' && <section className="data-section"><div className="filter-bar"><label className="search-field"><Search size={17} /><input aria-label="Search appointments" placeholder="Search customers or services..." value={search} onChange={event => { setSearch(event.target.value); setPage(0); }} /></label><select aria-label="Filter by status" value={status} onChange={event => { setStatus(event.target.value); setPage(0); }}><option value="all">All statuses</option><option value="scheduled">Scheduled</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select><input aria-label="Filter by date" type="date" value={date} onChange={event => { setDate(event.target.value); setPage(0); }} />{(search || date || status !== 'all') && <button className="icon-button" aria-label="Clear filters" title="Clear filters" onClick={() => { setSearch(''); setDate(''); setStatus('all'); setPage(0); }}><X size={16} /></button>}</div>{appointmentTable(filtered.slice(currentPage * 10, currentPage * 10 + 10))}{pagination()}</section>}
          {view === 'services' && <section className="data-section"><div className="section-heading"><h2>Service menu</h2><span className="small-muted">{activeServices.length} active / {services.length} total</span></div>{!services.length && <div className="empty-state"><Scissors size={28} /><h3>Your service menu starts here</h3><p>Add a service before booking appointments.</p><button className="secondary" onClick={() => setModal('service')}><Plus size={15} />Add service</button></div>}<div className="services-list">{services.map(service => <article className="service-row" key={service.id}><span className="service-icon"><Scissors size={21} /></span><div className="service-description"><h3>{service.name}</h3><span className="small-muted"><Clock3 size={13} />{service.duration_minutes} minutes</span></div><span className={`badge-status ${service.active ? 'scheduled' : 'cancelled'}`}>{service.active ? 'Active' : 'Inactive'}</span><strong className="service-price">{money(service.price, workspace.business.currency)}</strong><button className="icon-button" aria-label={`Edit ${service.name}`} title={`Edit ${service.name}`} onClick={() => { setEditingService(service); setModal('service'); }}><Pencil size={17} /></button></article>)}</div></section>}
          {view === 'customers' && <section className="data-section"><div className="filter-bar"><label className="search-field"><Search size={17} /><input aria-label="Search customers" placeholder="Search name or phone..." value={search} onChange={event => { setSearch(event.target.value); setPage(0); }} /></label><span className="small-muted">From appointment records</span></div><div className="customers-list">{filteredCustomers.slice(currentPage * 10, currentPage * 10 + 10).map((customer, index) => <div className="customer-row" key={customer.phone}><div className="person-cell"><span className={`avatar tint-${index % 4}`}>{initials(customer.name)}</span><div><strong>{customer.name}</strong><span>{customer.phone}</span></div></div><span className="small-muted">{customer.count} booking{customer.count === 1 ? '' : 's'}</span><button className="text-button" onClick={() => { navigate('appointments'); setSearch(customer.phone); }}>History<ArrowRight size={15} /></button></div>)}</div>{!filteredCustomers.length && <div className="empty-state"><Users size={28} /><h3>No customers found</h3><p>Customers appear here when appointments are added.</p></div>}{pagination()}</section>}
          {view === 'settings' && <BusinessSettings onSaved={saved} />}
          {view === 'receptionist' && <ReceptionistSettings onSaved={saved} />}
          {view === 'calls' && <CallsAndMessages />}
        </>}
        <footer className="page-footer"><span>Frontdesk <span className="footer-dot">.</span> Business workspace</span><span><ArrowDownLeft size={13} />{demo ? 'Local demo' : workspace ? 'Authenticated workspace' : 'Account setup'}</span></footer>
      </main>
    </div>
    {(modal || selected) && <Modal title={selected ? 'Appointment details' : modal === 'booking' ? 'New appointment' : modal === 'reset' ? 'Reset demo workspace?' : editingService ? 'Edit service' : 'Add service'} busy={busy} close={close}>
      {selected ? <AppointmentDetails appointment={selected} done={saved} /> : modal === 'booking' ? <BookingForm done={() => saved('Appointment booked.')} /> : modal === 'service' ? <ServiceForm service={editingService} done={() => saved('Service saved.')} /> : <div className="dialog-form"><p>Local demo changes will be replaced with fresh fictional records. No live business data is affected.</p><div className="form-actions"><button className="secondary" onClick={close}>Keep changes</button><button className="danger" onClick={() => { resetDemo(); close(); setNotice(''); }}>Reset demo</button></div></div>}
    </Modal>}
  </div>;
}

export default function WorkspaceApp({ demo = false }: { demo?: boolean }) {
  return <BusinessProvider demo={demo}><Dashboard /></BusinessProvider>;
}