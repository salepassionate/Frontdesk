'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

// Product profile fields (db/catalog_schema.sql › attribute_definitions). Their
// values are ordinary item.details rows keyed by the field's label, so items
// saved before the fields existed keep working; 'multi' values are ", "-joined.

export type AttributeKind = 'text' | 'choice' | 'multi' | 'notes' | 'number';

export type AttributeDefinition = {
  id: string; key: string; label: string; label_am: string; kind: AttributeKind;
  options: string[]; help: string; ai_use: string; sort_order: number;
};

type Detail = { key: string; value: string };

let cache: Promise<AttributeDefinition[]> | null = null;

/** The business's profile fields; [] for industries without any (or while loading). */
export function useAttributes() {
  const [attributes, setAttributes] = useState<AttributeDefinition[]>([]);
  useEffect(() => {
    let live = true;
    cache ??= api<{ attributes: AttributeDefinition[] }>('/api/catalog/attributes').then(data => data.attributes)
      .catch(() => { cache = null; return []; });
    void cache.then(list => { if (live) setAttributes(list); });
    return () => { live = false; };
  }, []);
  return attributes;
}

/** Title for the profile section, e.g. "Fragrance profile". */
export const profileTitle = (industry: string) => (industry === 'fragrance' ? 'Fragrance profile' : 'Product profile');

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** True when a details row belongs to one of the profile fields. */
export const isAttributeRow = (attributes: AttributeDefinition[], row: Detail) => attributes.some(attribute => same(attribute.label, row.key));

/** The stored value of a field (case-insensitive key match). */
export const attributeValue = (details: Detail[], attribute: AttributeDefinition) =>
  details.find(row => same(row.key, attribute.label))?.value ?? '';

/** Splits a stored 'multi' value. */
export const splitMulti = (value: string) => value.split(',').map(part => part.trim()).filter(Boolean);

/** Writes a field's value under its exact label; an empty value removes the row. */
export function setAttributeValue(details: Detail[], attribute: AttributeDefinition, value: string): Detail[] {
  const at = details.findIndex(row => same(row.key, attribute.label));
  if (!value.trim()) return details.filter((_, index) => index !== at);
  const row = { key: attribute.label, value };
  return at === -1 ? [...details, row] : details.map((item, index) => (index === at ? row : item));
}
