'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';

// Open/closed state of the phone sidebar drawer (below the lg breakpoint; desktop ignores it).
type NavDrawer = { open: boolean; setOpen: (open: boolean) => void; toggle: () => void };
const Context = createContext<NavDrawer>({ open: false, setOpen: () => undefined, toggle: () => undefined });

export function NavDrawerProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const toggle = useCallback(() => setOpen(value => !value), []);

  useEffect(() => { setOpen(false); }, [pathname]); // close on navigation

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    const desktop = window.matchMedia('(min-width: 1024px)');
    const onChange = () => { if (desktop.matches) setOpen(false); };
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden'; // no scrolling behind the drawer
    document.addEventListener('keydown', onKey);
    desktop.addEventListener('change', onChange);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', onKey);
      desktop.removeEventListener('change', onChange);
    };
  }, [open]);

  const value = useMemo(() => ({ open, setOpen, toggle }), [open, toggle]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useNavDrawer() { return useContext(Context); }
