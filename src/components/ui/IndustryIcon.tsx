import {
  Building2, Car, Dumbbell, Flame, FlaskConical, Flower2, Gem, GraduationCap, HeartPulse, Home,
  Package, Scale, Scissors, ShieldCheck, ShoppingBag, BedDouble, Smartphone, Wrench, type LucideIcon,
} from 'lucide-react';
import type { IndustryId } from '@/constants';
import type { ShopTemplateKey } from '@/constants/shop-templates';

/** Lucide icon per industry, used anywhere the product shows an industry picker or badge —
 * keeps the icon system consistent instead of mixing in the raw `emoji` field from INDUSTRIES. */
export const INDUSTRY_ICONS: Record<IndustryId, LucideIcon> = {
  real_estate: Home,
  legal: Scale,
  medical: HeartPulse,
  auto_dealership: Car,
  salon_spa: Scissors,
  fitness: Dumbbell,
  education: GraduationCap,
  home_services: Wrench,
  insurance: ShieldCheck,
  hospitality: BedDouble,
  retail: ShoppingBag,
  fragrance: Flower2,
  other: Building2,
};

export function IndustryIcon({ id, className }: { id: string; className?: string }) {
  const Icon = INDUSTRY_ICONS[id as IndustryId] ?? Building2;
  return <Icon className={className} />;
}

/** Lucide icon per fragrance shop-type template (setup wizard step 1) — same purpose as
 * INDUSTRY_ICONS, replacing the raw `emoji` field on ShopTemplate. */
export const SHOP_TEMPLATE_ICONS: Record<ShopTemplateKey, LucideIcon> = {
  boutique: Gem,
  oud_house: Flame,
  oil_decant: FlaskConical,
  online_reseller: Smartphone,
  wholesaler: Package,
};

export function ShopTemplateIcon({ id, className }: { id: string; className?: string }) {
  const Icon = SHOP_TEMPLATE_ICONS[id as ShopTemplateKey] ?? Package;
  return <Icon className={className} />;
}
