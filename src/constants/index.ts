// App-wide constants (docs/APP_SPEC.md §1.4, §8, §9). "CallFlow AI" is the
// clone's placeholder brand until we rebrand (CLONE_SPEC §10).

/** The platform's name everywhere in the app; set NEXT_PUBLIC_APP_NAME to rebrand (needs a restart/rebuild). */
// A relative import, not the `@/` alias: this file is loaded directly (not through
// the Next.js/webpack bundler) by `node --test` in tests/core.test.mjs, and plain
// Node doesn't understand the `@/` path alias.
import { BRAND } from '../config/brand.ts';
export { BRAND } from '../config/brand.ts';
export const APP_NAME = BRAND.name;

export type IndustryId =
  | 'real_estate' | 'legal' | 'medical' | 'auto_dealership' | 'salon_spa' | 'fitness'
  | 'education' | 'home_services' | 'insurance' | 'hospitality' | 'retail' | 'fragrance' | 'other';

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
  { id: 'fragrance', label: 'Perfume & Fragrance', emoji: '🌸',
    terms: { ...DEFAULT_TERMS, customers: 'Customers', customer: 'Customer' } },
  { id: 'other', label: 'Other Business', emoji: '🏢', terms: DEFAULT_TERMS },
];

export function industry(id: string) {
  return INDUSTRIES.find(entry => entry.id === id) ?? INDUSTRIES[INDUSTRIES.length - 1];
}

export function termsFor(industryId: string): IndustryTerms {
  return industry(industryId).terms;
}

/** Resolves industry terms, allowing business-specific overrides when customized. */
export function resolveTerms(industryId: string, custom?: Partial<IndustryTerms> | null): IndustryTerms {
  const base = termsFor(industryId);
  if (!custom || typeof custom !== 'object') return base;
  return {
    appointments: typeof custom.appointments === 'string' && custom.appointments.trim() ? custom.appointments.trim().slice(0, 40) : base.appointments,
    appointment: typeof custom.appointment === 'string' && custom.appointment.trim() ? custom.appointment.trim().slice(0, 40) : base.appointment,
    customers: typeof custom.customers === 'string' && custom.customers.trim() ? custom.customers.trim().slice(0, 40) : base.customers,
    customer: typeof custom.customer === 'string' && custom.customer.trim() ? custom.customer.trim().slice(0, 40) : base.customer,
  };
}

export type PlanId = 'free' | 'pro' | 'business';

/** Who someone is in a business (db/staff.sql): its owner or a staff member. */
export type Role = 'owner' | 'manager' | 'sales';
export const STAFF_ROLES = ['manager', 'sales'] as const;
export const ROLE_LABELS: Record<Role, string> = { owner: 'Owner', manager: 'Manager', sales: 'Salesperson' };

export const PLANS: Record<PlanId, { name: string; price: number; agents: number; bookings: number; features: string[] }> = {
  free: { name: 'Free', price: 0, agents: 1, bookings: 5,
    features: ['1 AI agent', '5 bookings total', 'Basic voice widget', 'Email support'] },
  pro: { name: 'Pro', price: 1500, agents: 10, bookings: 99,
    features: ['10 AI agents', 'Up to 99 bookings', 'All voice features', 'Priority support', 'Website builder'] },
  business: { name: 'Business', price: 5000, agents: Infinity, bookings: Infinity,
    features: ['Unlimited AI agents', 'Unlimited bookings', 'All Pro features', 'Dedicated support', 'Custom integrations'] },
};

/** Plan and Website Builder prices are charged in this currency (Chapa). */
export const PLATFORM_CURRENCY = 'ETB';

/** Plan / Website Builder price in the platform currency, whole units: "ETB 1,500". */
export function formatPlanPrice(amount: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: PLATFORM_CURRENCY, maximumFractionDigits: 0 }).format(amount);
}

export const WEBSITE_BUILDER_PRICE = 800;

export const VOICES = ['marin', 'cedar', 'alloy', 'ash', 'ballad', 'coral', 'echo', 'sage', 'shimmer', 'verse'] as const;
export const PERSONALITIES = ['professional', 'friendly', 'formal', 'casual'] as const;

/** What an agent is for. Sales agents qualify, recommend, handle doubts and always propose a next step. */
export const AGENT_ROLES = [
  { id: 'sales', label: 'Sales agent', hint: 'Qualifies buyers, recommends, answers doubts, always proposes a next step' },
  { id: 'receptionist', label: 'Receptionist', hint: 'Answers questions and books when asked' },
  { id: 'support', label: 'Customer support', hint: 'Helps existing customers; no selling' },
] as const;
export const SALES_STYLES = [
  { id: 'consultative', label: 'Consultative (soft)', hint: 'Advisor first; suggests the next step once' },
  { id: 'assertive', label: 'Assertive', hint: 'Confident and direct; asks for the next step clearly' },
] as const;
export const SALES_GOALS = [
  { id: 'visit', label: 'Book a site visit / appointment' },
  { id: 'callback', label: 'Get their number for a call-back' },
  { id: 'deposit', label: 'Reserve with a deposit' },
  { id: 'order', label: 'Take the order in chat (Telegram)' },
] as const;
export const INTERRUPTION_LEVELS = ['low', 'medium', 'high'] as const;

export const VOICE_LABELS: Record<(typeof VOICES)[number], string> = {
  marin: 'Marin - Natural Female (recommended)', cedar: 'Cedar - Natural Male (recommended)', alloy: 'Alloy - Neutral',
  ash: 'Ash - Clear Male', ballad: 'Ballad - Expressive Male', coral: 'Coral - Warm Female', echo: 'Echo - Male',
  sage: 'Sage - Calm Female', shimmer: 'Shimmer - Soft Female', verse: 'Verse - Versatile Male',
};

export const INTERRUPTION_LABELS: Record<(typeof INTERRUPTION_LEVELS)[number], string> = {
  low: 'Low - Let AI finish speaking', medium: 'Medium - Balanced', high: 'High - Interrupt immediately',
};

/** Agent languages: English first, then alphabetical (APP_SPEC C13). ISO 639-1 codes. */
export const LANGUAGES: { code: string; name: string }[] = [
  { code: 'en', name: 'English' },
  ...([
    ['af', 'Afrikaans'], ['sq', 'Albanian'], ['am', 'Amharic'], ['ar', 'Arabic'], ['hy', 'Armenian'], ['az', 'Azerbaijani'],
    ['eu', 'Basque'], ['be', 'Belarusian'], ['bn', 'Bengali'], ['bs', 'Bosnian'], ['bg', 'Bulgarian'], ['ca', 'Catalan'],
    ['zh', 'Chinese (Mandarin)'], ['hr', 'Croatian'], ['cs', 'Czech'], ['da', 'Danish'], ['nl', 'Dutch'], ['et', 'Estonian'],
    ['fi', 'Finnish'], ['fr', 'French'], ['gl', 'Galician'], ['ka', 'Georgian'], ['de', 'German'], ['el', 'Greek'],
    ['gu', 'Gujarati'], ['he', 'Hebrew'], ['hi', 'Hindi'], ['hu', 'Hungarian'], ['is', 'Icelandic'], ['id', 'Indonesian'],
    ['ga', 'Irish'], ['it', 'Italian'], ['ja', 'Japanese'], ['kn', 'Kannada'], ['kk', 'Kazakh'], ['ko', 'Korean'],
    ['lv', 'Latvian'], ['lt', 'Lithuanian'], ['mk', 'Macedonian'], ['ms', 'Malay'], ['ml', 'Malayalam'], ['mr', 'Marathi'],
    ['ne', 'Nepali'], ['no', 'Norwegian'], ['om', 'Oromo'], ['fa', 'Persian'], ['pl', 'Polish'], ['pt', 'Portuguese'],
    ['pa', 'Punjabi'], ['ro', 'Romanian'], ['ru', 'Russian'], ['sr', 'Serbian'], ['sk', 'Slovak'], ['sl', 'Slovenian'],
    ['so', 'Somali'], ['es', 'Spanish'], ['sw', 'Swahili'], ['sv', 'Swedish'], ['tl', 'Tagalog'], ['ta', 'Tamil'],
    ['te', 'Telugu'], ['th', 'Thai'], ['ti', 'Tigrinya'], ['tr', 'Turkish'], ['uk', 'Ukrainian'], ['ur', 'Urdu'],
    ['uz', 'Uzbek'], ['vi', 'Vietnamese'], ['cy', 'Welsh'], ['yo', 'Yoruba'], ['zu', 'Zulu'],
  ] as const).map(([code, name]) => ({ code, name })),
];

export const DAYS_OF_WEEK =['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const CURRENCIES: { code: string; name: string }[] = [
  { code: 'USD', name: 'US Dollar' }, { code: 'EUR', name: 'Euro' }, { code: 'GBP', name: 'British Pound' },
  { code: 'CAD', name: 'Canadian Dollar' }, { code: 'AUD', name: 'Australian Dollar' }, { code: 'INR', name: 'Indian Rupee' },
  { code: 'ETB', name: 'Ethiopian Birr' }, { code: 'KES', name: 'Kenyan Shilling' }, { code: 'NGN', name: 'Nigerian Naira' },
  { code: 'ZAR', name: 'South African Rand' }, { code: 'AED', name: 'UAE Dirham' }, { code: 'SAR', name: 'Saudi Riyal' },
];
