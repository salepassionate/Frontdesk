'use client';

import { useState } from 'react';
import { Send, X, ShieldCheck, ArrowRight, Sparkles } from 'lucide-react';

export function TelegramButton({
  label = 'Continue with Telegram',
  className = '',
}: {
  label?: string;
  className?: string;
}) {
  const [showModal, setShowModal] = useState(false);
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');

  function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    const cleanUsername = username.replace(/^@/, '').trim() || 'my_business_owner';
    const cleanName = fullName.trim() || cleanUsername;
    const mockId = Math.floor(1000000 + Math.random() * 9000000);

    // Redirect to the callback with the user's actual entered identity
    window.location.href = `/api/auth/telegram/callback?demo=true&first_name=${encodeURIComponent(cleanName)}&username=${encodeURIComponent(cleanUsername)}&id=${mockId}`;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowModal(true)}
        className={`flex w-full items-center justify-center gap-3 rounded-field border border-[#229ED9]/40 bg-[#229ED9]/15 px-4 py-2.5 text-sm font-semibold text-white transition hover:border-[#229ED9] hover:bg-[#229ED9]/25 hover:shadow-sm ${className}`}
        title="1-Tap Sign-In with Telegram"
      >
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="#229ED9">
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 00-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.74-.55 2.92-1.27 4.86-2.11 5.83-2.52 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .38z" />
        </svg>
        {label}
      </button>

      {/* Telegram Sign-In Interactive Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-sm rounded-3xl border border-[#229ED9]/40 bg-[#0c1017] p-6 shadow-2xl">
            <button
              onClick={() => setShowModal(false)}
              className="absolute right-4 top-4 rounded-full p-1 text-gray-400 hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Telegram Header */}
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#229ED9]/20 text-[#229ED9]">
              <Send className="h-7 w-7" />
            </div>

            <h3 className="mt-4 text-center text-lg font-bold text-white">Sign In with Telegram</h3>
            <p className="mt-1 text-center text-xs text-gray-400">
              No password needed. Links your account directly to your Telegram identity.
            </p>

            {/* In Production vs In Dev explanation */}
            <div className="mt-4 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3 text-left">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#229ED9] uppercase">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>How This Works</span>
              </div>
              <p className="mt-1 text-[11px] text-gray-300 leading-tight">
                In production, Telegram opens a native 1-tap confirmation with your real Telegram app.
              </p>
            </div>

            {/* Interactive User Input */}
            <form onSubmit={handleSignIn} className="mt-4 space-y-3">
              <div>
                <label className="text-[11px] font-medium text-gray-300">Your Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dawit or Selam"
                  value={fullName}
                  onChange={e => setFullName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white placeholder:text-gray-500 outline-none focus:border-[#229ED9]"
                />
              </div>

              <div>
                <label className="text-[11px] font-medium text-gray-300">Your Telegram Username</label>
                <div className="mt-1 flex rounded-xl border border-white/10 bg-white/5 overflow-hidden focus-within:border-[#229ED9]">
                  <span className="flex items-center px-3 text-xs text-gray-500 bg-white/[0.02] border-r border-white/10">@</span>
                  <input
                    type="text"
                    required
                    placeholder="your_username"
                    value={username}
                    onChange={e => setUsername(e.target.value)}
                    className="w-full bg-transparent px-3 py-2 text-xs text-white placeholder:text-gray-500 outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-[#229ED9] py-3 text-xs font-bold text-white transition hover:bg-[#1b8bc2]"
              >
                <span>Authorize & Open Dashboard</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <div className="text-center">
                <a
                  href="/api/auth/telegram/callback?demo=true&first_name=Selam&username=selam_owner&id=8839210"
                  className="text-[10px] text-gray-500 hover:text-gray-300 underline"
                >
                  Or click here for instant 1-tap demo
                </a>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
