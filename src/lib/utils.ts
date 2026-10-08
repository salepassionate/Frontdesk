// Small shared helpers (client- and server-safe).

export function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(' ');
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts.length === 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[1][0]).toUpperCase();
}

export function slugify(text: string) {
  return text.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim()
    .replace(/[\s_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'business';
}

export function formatPrice(amount: number, currency = 'USD') {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 2 }).format(amount);
}

/** Service price as shown in the app: "$20.00", "Starting at $49.00", "Call for Price", "$50.00 – $90.00". */
export function formatServicePrice(priceType: string, price: number, priceMax: number | null = null, currency = 'USD') {
  if (priceType === 'call_for_price') return 'Call for Price';
  if (priceType === 'free') return 'Free';
  if (priceType === 'starting_at') return `Starting at ${formatPrice(price, currency)}`;
  if (priceType === 'range' && priceMax !== null) return `${formatPrice(price, currency)} – ${formatPrice(priceMax, currency)}`;
  return formatPrice(price, currency);
}

/** Time-of-day greeting shown on the dashboard overview ("Good afternoon"). */
export function greeting(date = new Date()) {
  const hour = date.getHours();
  return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
}
