// Website Builder content (APP_SPEC C18, A2). Pure data + helpers, shared by
// the editor, its live preview and the published site /sites/{slug}.

export type TemplateId = 'clarity' | 'pulse' | 'serenity';

export const TEMPLATES: { id: TemplateId; name: string; descriptor: string }[] = [
  { id: 'clarity', name: 'Clarity', descriptor: 'Clean · Minimal · White' },
  { id: 'pulse', name: 'Pulse', descriptor: 'Bold · Dark · Modern' },
  { id: 'serenity', name: 'Serenity', descriptor: 'Warm · Soft · Elegant' },
];

export const FONTS = ['Inter', 'Georgia', 'Poppins', 'Playfair Display'] as const;
export type FontId = (typeof FONTS)[number];

export type SiteService = { icon: string; name: string; description: string; duration: string; price: string };
export type SiteMember = { name: string; role: string; bio: string; photo: string };
export type SiteReview = { name: string; quote: string; type: string; rating: number };
export type SiteFaq = { question: string; answer: string };

export type SiteContent = {
  logo: string; title: string; description: string;
  hero: { headline: string; subheadline: string; image: string; ctaPrimary: string; ctaSecondary: string; years: string; clients: string; satisfaction: string };
  about: { mission: string; story: string; image: string; badges: string[] };
  services: SiteService[];
  team: SiteMember[];
  testimonials: SiteReview[];
  partners: string[];
  faqs: SiteFaq[];
  contact: { phone: string; email: string; address: string; hours: string; map: string };
  footer: { tagline: string };
};

export type Website = {
  slug: string; template: TemplateId; primary_color: string; secondary_color: string; font: FontId;
  agent_id: string | null; content: SiteContent; is_published: boolean;
  subscription_status: 'none' | 'active' | 'canceled'; subscription_period_end: string | null;
};

/** The video's default content (APP_SPEC C18), with the business's name. */
export function defaultContent(businessName: string, contact: Partial<SiteContent['contact']> = {}): SiteContent {
  return {
    logo: '', title: businessName, description: `${businessName} — expert service, available 24/7 with our AI receptionist.`,
    hero: {
      headline: 'Expert Service, Exceptional Results',
      subheadline: 'We help clients get the best experience with expert guidance and personalized service from our dedicated team — available 24/7 via AI.',
      image: '', ctaPrimary: 'Book an Appointment', ctaSecondary: 'Call Now', years: '10', clients: '2500', satisfaction: '98',
    },
    about: {
      mission: 'We believe every client deserves personalized, expert service. Our team combines years of expertise with modern tools — including a 24/7 AI receptionist — so you always get answers and appointments when you need them.',
      story: '', image: '',
      badges: ['Licensed Professionals', 'Accepting New Clients', 'Virtual Consultations Available', 'Free Initial Assessment'],
    },
    services: [
      { icon: '📋', name: 'Initial Consultation', description: 'A comprehensive consultation to understand your needs, goals, and timeline before we get started.', duration: '60 min', price: 'Free' },
      { icon: '⭐', name: 'Core Service', description: 'Our primary offering — delivered with precision, care, and attention to detail to meet your specific requirements.', duration: '90 min', price: 'From $150' },
      { icon: '💎', name: 'Premium Package', description: 'Complete end-to-end service with priority scheduling, detailed reporting, and dedicated support.', duration: 'Custom', price: 'Contact us' },
    ],
    team: [
      { name: 'Sarah Johnson', role: 'Managing Director', bio: 'Leads our team with 15+ years of experience and a passion for client success.', photo: '' },
      { name: 'Michael Chen', role: 'Senior Specialist', bio: 'Known for meticulous work and clear advice that puts clients at ease.', photo: '' },
      { name: 'Emily Rodriguez', role: 'Client Success Lead', bio: 'Makes sure every client feels heard, supported and well looked after.', photo: '' },
    ],
    testimonials: [
      { name: 'Sarah M.', quote: 'Booking was effortless and the team was wonderful from start to finish. Highly recommend!', type: 'New Client', rating: 5 },
      { name: 'James T.', quote: 'Professional, friendly and always on time. The AI assistant answered my questions at midnight!', type: 'Returning Client', rating: 5 },
      { name: 'Linda K.', quote: "I've been coming here for years — consistently excellent service every single visit.", type: 'Long-term Client', rating: 5 },
    ],
    partners: ['Core Services', 'Premium Packages', 'Consultations', 'Follow-up Care', 'Group Bookings', 'Corporate Plans'],
    faqs: [
      { question: 'How do I book an appointment?', answer: 'Tap “Book” on this page or talk to our AI assistant any time — it checks live availability and books you in seconds.' },
      { question: 'Do you offer same-day appointments?', answer: 'Often, yes. Ask the AI assistant for today’s open times.' },
      { question: 'What areas do you serve?', answer: 'We serve our city and the surrounding area. Contact us if you are unsure.' },
      { question: 'Do you offer virtual consultations?', answer: 'Yes — many consultations can be done by phone or video.' },
    ],
    contact: {
      phone: contact.phone || '(555) 123-4567', email: contact.email || 'hello@yourbusiness.com',
      address: contact.address || '123 Business Avenue, Suite 100, Your City, ST 12345',
      hours: contact.hours || 'Mon–Fri 9am–6pm · Sat 10am–4pm', map: '',
    },
    footer: { tagline: 'Your trusted partner for exceptional service.' },
  };
}

/** Fills missing fields of stored content from the defaults (older/partial saves). */
export function withDefaults(stored: Partial<SiteContent> | null | undefined, businessName: string): SiteContent {
  const base = defaultContent(businessName);
  const value = stored ?? {};
  return {
    ...base, ...value,
    hero: { ...base.hero, ...(value.hero ?? {}) },
    about: { ...base.about, ...(value.about ?? {}) },
    contact: { ...base.contact, ...(value.contact ?? {}) },
    footer: { ...base.footer, ...(value.footer ?? {}) },
  };
}

/**
 * Google Maps embed URL from what the owner typed: "lat, lng" coordinates, an
 * existing maps/embed URL, or any address text. Never an arbitrary URL.
 */
export function mapEmbedUrl(input: string) {
  const text = input.trim();
  if (!text) return null;
  const coords = /^(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/.exec(text);
  if (coords) return `https://www.google.com/maps?q=${coords[1]},${coords[2]}&output=embed`;
  if (/^https:\/\/www\.google\.com\/maps\/embed\?/.test(text)) return text;
  return `https://www.google.com/maps?q=${encodeURIComponent(text)}&output=embed`;
}

export const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])$/;
