'use client';

import { useEffect } from 'react';

/**
 * Mirrors the business's theme and accent onto <body>, so things rendered outside the dashboard
 * wrapper (toasts, the page behind an overscroll) follow the same look. Removed again on leaving the dashboard.
 */
export function ThemeSync({ theme, vars }: { theme: string; vars: Record<string, string | number | undefined> }) {
  const serialized = JSON.stringify(vars);
  useEffect(() => {
    const names = Object.entries(JSON.parse(serialized) as typeof vars).filter(([, value]) => value !== undefined).map(([name, value]) => {
      document.body.style.setProperty(name, String(value));
      return name;
    });
    document.body.dataset.theme = theme;
    return () => {
      delete document.body.dataset.theme;
      names.forEach(name => document.body.style.removeProperty(name));
    };
  }, [theme, serialized]);
  return null;
}
