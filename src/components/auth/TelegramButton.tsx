'use client';

import { useEffect, useRef } from 'react';
import { Send } from 'lucide-react';

const BOT_USERNAME = process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME?.trim() || '';

/**
 * Real Telegram Login Widget (https://core.telegram.org/widgets/login): Telegram's own script
 * renders an iframe button and, on click, runs the actual auth flow inside Telegram itself —
 * this app never sees a password or any unverified identity claim. `data-auth-url` has Telegram
 * redirect back here with the login signed (id, auth_date, hash, ...); the callback route
 * verifies that signature against TELEGRAM_BOT_TOKEN before trusting any of it.
 *
 * Telegram only runs this widget on a domain registered for the bot via @BotFather's
 * /setdomain — it will refuse to render (or to authenticate) on localhost/127.0.0.1.
 */
export function TelegramButton({ className = '' }: { className?: string }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!BOT_USERNAME || !containerRef.current) return;
    const script = document.createElement('script');
    script.src = 'https://telegram.org/js/telegram-widget.js?22';
    script.async = true;
    script.setAttribute('data-telegram-login', BOT_USERNAME);
    script.setAttribute('data-size', 'medium');
    script.setAttribute('data-radius', '10');
    script.setAttribute('data-auth-url', `${window.location.origin}/api/auth/telegram/callback`);
    script.setAttribute('data-request-access', 'write');
    containerRef.current.appendChild(script);
    return () => { if (containerRef.current) containerRef.current.innerHTML = ''; };
  }, []);

  if (!BOT_USERNAME) {
    return (
      <div title="Set NEXT_PUBLIC_TELEGRAM_BOT_USERNAME and TELEGRAM_BOT_TOKEN to enable Telegram Sign-In"
        className={`flex w-full cursor-not-allowed items-center justify-center gap-3 rounded-field border border-ink-600 bg-ink-800 px-4 py-2.5 text-sm font-semibold text-gray-500 ${className}`}>
        <Send className="h-4 w-4" /> Telegram Sign-In not configured
      </div>
    );
  }

  return <div ref={containerRef} className={`flex w-full justify-center ${className}`} />;
}
