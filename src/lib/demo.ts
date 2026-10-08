import { fromZonedTime } from 'date-fns-tz';
import { defaultAiSettings, defaultHours, localParts, type Workspace } from './booking';

export const demoStorageKey = 'frontdesk-demo-v1';

export function createDemo(): Workspace {
  const business = {
    id: crypto.randomUUID(), name: 'Luma Studio', industry: 'salon' as const,
    timezone: 'Africa/Addis_Ababa', currency: 'ETB' as const, phone: '',
    opening_hours: defaultHours.map(hours => ({ ...hours, closed: false })),
    ...defaultAiSettings,
  };
  const services = [
    { name: 'Cut & finish', duration_minutes: 45, price: 650 },
    { name: 'Wash & styling', duration_minutes: 30, price: 450 },
    { name: 'Color consultation', duration_minutes: 30, price: 300 },
    { name: 'Scalp treatment', duration_minutes: 60, price: 900 },
  ].map(service => ({ ...service, id: crypto.randomUUID(), business_id: business.id, active: true }));
  const names = ['Alex Morgan', 'Jordan Lee', 'Taylor James', 'Sam Ellis', 'Casey Lane', 'Robin Blake', 'Jamie Parker', 'Drew Avery'];
  const today = localParts(new Date().toISOString(), business.timezone).date;
  const appointments = names.map((customer_name, index) => {
    const day = new Date(`${today}T12:00:00Z`);
    day.setUTCDate(day.getUTCDate() + Math.floor(index / 4));
    const date = day.toISOString().slice(0, 10);
    const service = services[index % services.length];
    const starts_at = fromZonedTime(`${date}T${String(9 + (index % 4) * 2).padStart(2, '0')}:00:00`, business.timezone).toISOString();
    const ends_at = new Date(Date.parse(starts_at) + service.duration_minutes * 60000).toISOString();
    return {
      id: crypto.randomUUID(), business_id: business.id, service_id: service.id,
      customer_name, customer_phone: `+120255501${String(index + 10).padStart(2, '0')}`,
      starts_at, ends_at, status: Date.parse(ends_at) < Date.now() ? 'completed' as const : 'scheduled' as const,
      notes: 'Fictional demonstration appointment.',
    };
  });
  return { business, services, appointments };
}