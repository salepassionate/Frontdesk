export type Hours = { day: number; open: string; close: string; closed: boolean };
export const industries = {
  salon: 'Salon & beauty', auto_repair: 'Auto repair', restaurant: 'Restaurant & cafe', clinic: 'Clinic',
  dental: 'Dental', real_estate: 'Real estate', retail: 'Shop & retail', other: 'Other',
} as const;
export type Industry = keyof typeof industries;
export type Faq = { question: string; answer: string };
export type TransferContact = { name: string; number: string; description: string };
export type Business = {
  id: string;
  name: string;
  industry: Industry;
  timezone: string;
  currency: 'ETB' | 'USD' | 'GBP';
  phone: string;
  opening_hours: Hours[];
  ai_enabled: boolean;
  ai_greeting: string;
  ai_personality: string;
  ai_faqs: Faq[];
  ai_transfer_contacts: TransferContact[];
};
export type Service = {
  id: string;
  business_id: string;
  name: string;
  duration_minutes: number;
  price: number;
  active: boolean;
};
export type Appointment = {
  id: string;
  business_id: string;
  service_id: string;
  customer_name: string;
  customer_phone: string;
  starts_at: string;
  ends_at: string;
  status: 'scheduled' | 'completed' | 'cancelled';
  notes: string;
  source?: 'dashboard' | 'ai';
};
export type Workspace = { business: Business; services: Service[]; appointments: Appointment[] };

export const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const timezones = ['Africa/Addis_Ababa', 'UTC', 'Europe/London', 'America/New_York'];
export const defaultAiSettings = { ai_enabled: true, ai_greeting: '', ai_personality: '', ai_faqs: [] as Faq[], ai_transfer_contacts: [] as TransferContact[] };
export const defaultHours: Hours[] = weekdays.map((_, day) => ({ day, open: '09:00', close: '18:00', closed: day === 0 }));

export function validateBusiness(business: Business): string | null {
  if (business.name.trim().length < 2 || business.name.trim().length > 80) return 'Business name must be 2 to 80 characters.';
  if (!timezones.includes(business.timezone)) return 'Select a supported time zone.';
  if (!(business.industry in industries)) return 'Select a supported industry.';
  if (!['ETB', 'USD', 'GBP'].includes(business.currency)) return 'Select a supported currency.';
  if (business.phone.length > 40) return 'Business phone must be 40 characters or fewer.';
  if (business.opening_hours.length !== 7) return 'Set opening hours for all seven days.';
  for (const [day, hours] of business.opening_hours.entries()) {
    if (hours.day !== day || typeof hours.closed !== 'boolean') return 'Invalid weekly schedule.';
    if (![hours.open, hours.close].every(time => /^([01]\d|2[0-3]):[0-5]\d$/.test(time))) return 'Enter valid opening and closing times.';
    if (hours.open >= hours.close) return 'Closing time must be after opening time.';
  }
  if (business.ai_greeting.length > 300) return 'Greeting must be 300 characters or fewer.';
  if (business.ai_personality.length > 2000) return 'Personality must be 2,000 characters or fewer.';
  if (business.ai_faqs.length > 50) return 'Use at most 50 FAQs.';
  if (business.ai_faqs.some(faq => !faq.question.trim() || !faq.answer.trim())) return 'Every FAQ needs a question and an answer.';
  if (business.ai_transfer_contacts.length > 20) return 'Use at most 20 transfer contacts.';
  if (business.ai_transfer_contacts.some(contact => !contact.name.trim() || !/^\+?[0-9][0-9 ().-]{4,39}$/.test(contact.number))) return 'Every transfer contact needs a name and a valid phone number.';
  return null;
}

export function validateService(service: Service): string | null {
  if (service.name.trim().length < 2 || service.name.trim().length > 80) return 'Service name must be 2 to 80 characters.';
  if (!Number.isInteger(service.duration_minutes) || service.duration_minutes < 5 || service.duration_minutes > 480) return 'Duration must be 5 to 480 whole minutes.';
  if (!Number.isFinite(service.price) || service.price < 0 || service.price > 1000000) return 'Price must be between 0 and 1,000,000.';
  return null;
}

export function localParts(instant: string, timezone: string) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'long',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(instant));
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return { date: `${values.year}-${values.month}-${values.day}`, time: `${values.hour}:${values.minute}`, day: weekdays.indexOf(values.weekday) };
}

export function bookingError(workspace: Workspace, appointment: Appointment, now = Date.now()): string | null {
  const { business, services, appointments } = workspace;
  const service = services.find(item => item.id === appointment.service_id && item.business_id === business.id && item.active);
  if (appointment.business_id !== business.id || !service) return 'Choose an active service for this business.';
  if (appointment.customer_name.trim().length < 2 || appointment.customer_name.trim().length > 80) return 'Customer name must be 2 to 80 characters.';
  if (!/^[+\d][\d\s().-]{5,39}$/.test(appointment.customer_phone)) return 'Enter a valid customer phone number.';
  if (appointment.notes.length > 500) return 'Notes must be 500 characters or fewer.';
  const starts = Date.parse(appointment.starts_at);
  if (!Number.isFinite(starts) || starts <= now || starts > now + 366 * 86400000) return 'Choose a future appointment within the next year.';
  const ends = starts + service.duration_minutes * 60000;
  if (Date.parse(appointment.ends_at) !== ends) return 'Appointment duration must match the service.';
  const start = localParts(appointment.starts_at, business.timezone);
  const end = localParts(appointment.ends_at, business.timezone);
  const hours = business.opening_hours[start.day];
  if (!hours || hours.closed || start.date !== end.date || start.time < hours.open || end.time > hours.close) return 'Choose a time within business opening hours.';
  if (appointments.some(existing => existing.business_id === business.id && existing.id !== appointment.id && existing.status !== 'cancelled' && Date.parse(existing.starts_at) < ends && Date.parse(existing.ends_at) > starts)) return 'This time overlaps another appointment.';
  return null;
}