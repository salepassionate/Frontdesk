'use client';

import { useState, type InputHTMLAttributes } from 'react';
import { Eye, EyeOff, type LucideIcon } from 'lucide-react';
import { Input } from '@/components/ui/Field';
import { cn } from '@/lib/utils';

/** Password field with an eye toggle and optional leading icon. */
export function PasswordInput({ icon: Icon, className, ...props }: InputHTMLAttributes<HTMLInputElement> & { icon?: LucideIcon }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      {Icon && <Icon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />}
      <Input {...props} type={show ? 'text' : 'password'} className={cn('pr-10', Icon && 'pl-10', className)} />
      <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-300">
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}
