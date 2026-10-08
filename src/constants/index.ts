// App-wide constants (docs/APP_SPEC.md §1.4, §8, §9). "CallFlow AI" is the
// clone's placeholder brand until we rebrand (CLONE_SPEC §10).

export const APP_NAME = 'CallFlow AI';

export type IndustryId =
  | 'real_estate' | 'legal' | 'medical' | 'auto_dealership' | 'salon_spa' | 'fitness'
  | 'education' | 'home_services' | 'insurance' | 'hospitality' | 'retail' | 'other';

/** Words that change with the business's industry. */
export type IndustryTerms = {
  appointments: string;   // sidebar item / page title, e.g. "Test Drives"
  appointment: string;    // singular, e.g. "Test Drive"
  customers: string;      // sidebar item / page title, e.g. "Patients"
  customer: string;
};

const DEFAULT_TERMS: IndustryTerms = {
  appointments: 'Appointments', appointment: 'Appointment', customers: 'Clients', customer: 'Client',
};

export const INDUSTRIES: { id: IndustryId; label: string; emoji: string; terms: IndustryTerms }[] = [
  { id: 'real_estate', label: 'Real Estate', emoji: '🏠', terms: DEFAULT_TERMS },
  { id: 'legal', label: 'Legal Services', emoji: '⚖️', terms: DEFAULT_TERMS },
  { id: 'medical', label: 'Medical & Healthcare', emoji: '🏥',
    terms: { ...DEFAULT_TERMS, customers: 'Patients', customer: 'Patient' } },
  { id: 'auto_dealership', label: 'Auto Dealership', emoji: '🚗',
    terms: { appointments: 'Test Drives', appointment: 'Test Drive', customers: 'Customers', customer: 'Customer' } },
  { id: 'salon_spa', label: 'Salon & Spa', emoji: '💇', terms: DEFAULT_TERMS },
  { id: 'fitness', label: 'Fitness & Wellness', emoji: '💪', terms: DEFAULT_TERMS },
  { id: 'education', label: 'Education & Tutoring', emoji: '📚', terms: DEFAULT_TERMS },
  { id: 'home_services', label: 'Home Services', emoji: '🔧', terms: DEFAULT_TERMS },
  { id: 'insurance', label: 'Insurance', emoji: '🛡️', terms: DEFAULT_TERMS },
  { id: 'hospitality', label: 'Hospitality & Travel', emoji: '🏨', terms: DEFAULT_TERMS },
  { id: 'retail', label: 'Retail & Shopping', emoji: '🛍️', terms: DEFAULT_TERMS },
  { id: 'other', label: 'Other Business', emoji: '🏢', terms: DEFAULT_TERMS },
];

export function industry(id: string) {
  return INDUSTRIES.find(entry => entry.id === id) ?? INDUSTRIES[INDUSTRIES.length - 1];
}

export function termsFor(industryId: string): IndustryTerms {
  return industry(industryId).terms;
}

export type PlanId = 'free' | 'pro' | 'business';

export const PLANS: Record<PlanId, { name: string; price: number; agents: number; bookings: number; features: string[] }> = {
  free: { name: 'Free', price: 0, agents: 1, bookings: 5,
    features: ['1 AI agent', '5 bookings total', 'Basic voice widget', 'Email support'] },
  pro: { name: 'Pro', price: 49, agents: 10, bookings: 99,
    features: ['10 AI agents', 'Up to 99 bookings', 'All voice features', 'Priority support', 'Website builder'] },
  business: { name: 'Business', price: 199, agents: Infinity, bookings: Infinity,
    features: ['Unlimited AI agents', 'Unlimited bookings', 'All Pro features', 'Dedicated support', 'Custom integrations'] },
};

export const WEBSITE_BUILDER_PRICE = 29;

export const VOICES = ['marin', 'cedar', 'alloy', 'ash', 'ballad', 'coral', 'echo', 'sage', 'shimmer', 'verse'] as const;
export const PERSONALITIES = ['professional', 'friendly', 'formal', 'casual'] as const;
export const INTERRUPTION_LEVELS = ['low', 'medium', 'high'] as const;

export const DAYS_OF_WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const CURRENCIES: { code: string; name: string }[] = [
  { code: 'USD', name: 'US Dollar' }, { code: 'EUR', name: 'Euro' }, { code: 'GBP', name: 'British Pound' },
  { code: 'CAD', name: 'Canadian Dollar' }, { code: 'AUD', name: 'Australian Dollar' }, { code: 'INR', name: 'Indian Rupee' },
  { code: 'ETB', name: 'Ethiopian Birr' }, { code: 'KES', name: 'Kenyan Shilling' }, { code: 'NGN', name: 'Nigerian Naira' },
  { code: 'ZAR', name: 'South African Rand' }, { code: 'AED', name: 'UAE Dirham' }, { code: 'SAR', name: 'Saudi Riyal' },
];
