'use client';

import { useState } from 'react';
import { Bot, Sparkles, ArrowRight, ShieldCheck, HeartPulse, Wrench, Scissors, Home, Flower2 } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

interface IndustryDemo {
  id: string;
  name: string;
  emoji: string;
  icon: typeof Wrench;
  tagline: string;
  agentName: string;
  agentRole: string;
  terminology: string;
  services: { name: string; price: string; duration: string }[];
  chatHistory: { role: 'user' | 'assistant'; text: string; buttons?: string[] }[];
}

const DEMOS: IndustryDemo[] = [
  {
    id: 'fragrance',
    name: 'Perfume & Fragrance Retail',
    emoji: '🌸',
    icon: Flower2,
    tagline: 'Instant product lookup, size & price info, and order-taking entirely on Telegram',
    agentName: 'Selam · Shop Assistant',
    agentRole: 'AI Fragrance Consultant',
    terminology: 'Telegram Orders & Delivery',
    services: [
      { name: 'Lattafa Khamrah Oud EDP (50ml)', price: 'ETB 2,800', duration: 'In stock' },
      { name: 'Arabian Oud Rose Attar (12ml)', price: 'ETB 1,200', duration: 'In stock' },
      { name: 'Gift Wrapping + Delivery', price: 'ETB 150', duration: 'Same-day' },
    ],
    chatHistory: [
      { role: 'user', text: 'Hi, do you have Khamrah Oud in stock? And how much is delivery?' },
      {
        role: 'assistant',
        text: 'Welcome to Addis Oud & Attar! 🌸\n\nYes, Khamrah Oud EDP (50ml) is ETB 2,800 and in stock. Delivery in Addis Ababa is ETB 150, same-day.\n\nWant me to start your order?',
        buttons: ['🛍️ Order Khamrah Oud', '📦 Delivery Areas', '📸 See Bottle Photos'],
      },
    ],
  },
  {
    id: 'auto',
    name: 'Auto Repair & Dealership',
    emoji: '🚗',
    icon: Wrench,
    tagline: 'Instant test drive bookings, service quotes & inspection photos',
    agentName: 'Max · Service Advisor',
    agentRole: 'AI Sales Consultant',
    terminology: 'Test Drives & Service Visits',
    services: [
      { name: 'Comprehensive Brake & Rotor Inspection', price: '$79.00', duration: '45 min' },
      { name: 'Synthetic Oil & Filter Service', price: '$49.00', duration: '30 min' },
      { name: '2024 Honda Civic Test Drive', price: 'Free', duration: '30 min' },
    ],
    chatHistory: [
      { role: 'user', text: 'Hi! Can I test drive the 2024 Civic and check brake service pricing?' },
      {
        role: 'assistant',
        text: '👋 Welcome to Apex Motors!\n\nI can certainly help you with both:\n• 2024 Civic Test Drive: Complimentary (30 min)\n• Brake & Rotor Inspection: $79.00\n\nWould you like to book a slot for tomorrow at 10:30 AM or 2:00 PM?',
        buttons: ['📅 Book Tomorrow 10:30 AM', '📅 Book Tomorrow 2:00 PM', '📸 View Car Photos'],
      },
    ],
  },
  {
    id: 'dental',
    name: 'Dental & Healthcare',
    emoji: '🏥',
    icon: HeartPulse,
    tagline: 'Warm patient reception, dental consultations & insurance info',
    agentName: 'Clara · Patient Coordinator',
    agentRole: 'AI Receptionist',
    terminology: 'Patient Appointments',
    services: [
      { name: 'New Patient Comprehensive Exam & X-Ray', price: '$120.00', duration: '60 min' },
      { name: 'Laser Teeth Whitening', price: '$199.00', duration: '45 min' },
      { name: 'Routine Preventative Cleaning', price: '$85.00', duration: '40 min' },
    ],
    chatHistory: [
      { role: 'user', text: 'Hello, do you accept new patients and do teeth whitening?' },
      {
        role: 'assistant',
        text: 'Warm greetings from Horizon Dental! 🦷\n\nYes, we are actively accepting new patients. Our Laser Teeth Whitening is $199 (45 min) with immediate same-day shade improvement.\n\nCan I book you for an examination and whitening visit this week?',
        buttons: ['📅 Book New Patient Visit', '🕒 Operating Hours', '📍 Clinic Location'],
      },
    ],
  },
  {
    id: 'salon',
    name: 'Salon & Spa',
    emoji: '💇',
    icon: Scissors,
    tagline: 'Style consultations, portfolio photos & treatment appointments',
    agentName: 'Bella · Beauty Concierge',
    agentRole: 'AI Stylist & Consultant',
    terminology: 'Styling & Spa Bookings',
    services: [
      { name: 'Signature Balayage & Blowout', price: '$180.00', duration: '120 min' },
      { name: 'Revitalizing Facial Treatment', price: '$95.00', duration: '60 min' },
      { name: 'Gel Manicure & Nail Art', price: '$55.00', duration: '45 min' },
    ],
    chatHistory: [
      { role: 'user', text: 'Can I see photos of your balayage work and book for Saturday?' },
      {
        role: 'assistant',
        text: '✨ Welcome to Bella Studio!\n\nHere are 4 recent transformations from our color specialists. Our Balayage & Blowout is $180.\n\nWe have open slots this Saturday at 1:00 PM and 3:30 PM. Which works best for you?',
        buttons: ['📅 Saturday at 1:00 PM', '📅 Saturday at 3:30 PM', '📸 View Gallery'],
      },
    ],
  },
  {
    id: 'realestate',
    name: 'Real Estate & Properties',
    emoji: '🏠',
    icon: Home,
    tagline: '24/7 buyer inquiries, virtual tours & private tour bookings',
    agentName: 'Lucas · Property Consultant',
    agentRole: 'AI Real Estate Agent',
    terminology: 'Private Showings',
    services: [
      { name: 'Exclusive Villa Private Tour', price: 'Free', duration: '45 min' },
      { name: 'Penthouse Virtual Walkthrough', price: 'Free', duration: '30 min' },
      { name: 'Investment Advisory Consultation', price: 'Free', duration: '30 min' },
    ],
    chatHistory: [
      { role: 'user', text: 'Are private viewings available for the downtown penthouse?' },
      {
        role: 'assistant',
        text: 'Welcome! 🏢\n\nYes, the Downtown Penthouse (3 Bed / 3.5 Bath with private terrace) is available for private showings. We have appointments open tomorrow afternoon.\n\nWould you like a private tour at 2:00 PM or 4:30 PM?',
        buttons: ['📅 Book Tour Tomorrow 2:00 PM', '📅 Book Tour Tomorrow 4:30 PM', '📸 Property Photos'],
      },
    ],
  },
];

export function IndustryShowcase() {
  const [selectedId, setSelectedId] = useState('fragrance');
  const active = DEMOS.find(d => d.id === selectedId) || DEMOS[0];

  return (
    <section className="relative overflow-hidden py-24 border-y border-ink-800 bg-ink-950/40">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="text-center">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-brand/30 bg-brand/10 px-3 py-1 text-xs font-semibold tracking-wider text-brand-bright uppercase">
            <Sparkles className="h-3.5 w-3.5" /> Built For Your Business
          </div>
          <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Tailored to Your Industry. <br className="hidden sm:inline" />
            Connected to Telegram & Web.
          </h2>
          <p className="mt-3 text-base text-muted max-w-2xl mx-auto">
            From perfume shops and retail to auto repair, dental clinics, salons and real estate, your AI acts as a dedicated shop assistant or receptionist with your exact products, terminology, and photo albums.
          </p>
        </div>

        {/* Industry Switcher Tabs */}
        <div className="mt-10 flex flex-wrap justify-center gap-2">
          {DEMOS.map(demo => {
            const Icon = demo.icon;
            const isSelected = demo.id === active.id;
            return (
              <button
                key={demo.id}
                type="button"
                onClick={() => setSelectedId(demo.id)}
                className={cn(
                  'flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-all',
                  isSelected
                    ? 'border-brand bg-brand text-white shadow-lg shadow-brand/25 scale-105'
                    : 'border-ink-750 bg-ink-850 text-gray-300 hover:border-ink-600 hover:bg-ink-800'
                )}
              >
                <Icon className="h-4 w-4" />
                <span>{demo.name}</span>
              </button>
            );
          })}
        </div>

        {/* Interactive Showcase Grid */}
        <div className="mt-12 grid gap-8 lg:grid-cols-12 items-center">
          {/* Left Column: Business & Persona Details */}
          <div className="lg:col-span-6 space-y-6">
            <div className="rounded-2xl border border-ink-750 bg-ink-900/90 p-6 shadow-xl backdrop-blur-sm">
              <div className="flex items-center justify-between pb-4 border-b border-ink-800">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand/15 text-brand-bright border border-brand/30">
                    <Bot className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white">{active.agentName}</h3>
                    <div className="text-xs text-brand-bright font-medium">{active.agentRole}</div>
                  </div>
                </div>
                <div className="rounded-full bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-1 text-[11px] font-medium text-emerald-400 flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                  Active 24/7
                </div>
              </div>

              <div className="mt-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-muted">Core Capabilities</div>
                <p className="mt-1 text-sm text-gray-200">{active.tagline}</p>
              </div>

              <div className="mt-5">
                <div className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Starter Catalog ({active.terminology})
                </div>
                <div className="mt-2 space-y-2">
                  {active.services.map((svc, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between rounded-lg border border-ink-800 bg-ink-850/80 px-3.5 py-2 text-xs"
                    >
                      <span className="font-medium text-gray-200">{svc.name}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-muted">{svc.duration}</span>
                        <span className="font-bold text-white">{svc.price}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-ink-800 flex items-center justify-between text-xs text-muted">
                <span className="flex items-center gap-1.5 text-gray-400">
                  <ShieldCheck className="h-4 w-4 text-emerald-400" /> Grounded in Business Knowledge
                </span>
                <Link href="/signup" className="font-semibold text-brand-bright hover:underline inline-flex items-center gap-1">
                  Try with your business <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          </div>

          {/* Right Column: Telegram Live Chat Mockup */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-ink-700 bg-ink-900 shadow-2xl overflow-hidden">
              {/* Telegram App Header */}
              <div className="flex items-center justify-between border-b border-ink-800 bg-sky-950/40 px-4 py-3">
                <div className="flex items-center gap-3">
                  <div className="relative flex h-9 w-9 items-center justify-center rounded-full bg-sky-600 text-white font-bold text-sm shadow">
                    <Bot className="h-5 w-5" />
                    <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-ink-900 bg-emerald-400" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5 text-sm font-semibold text-white">
                      <span>@{active.id}_assistant_bot</span>
                      <span className="rounded bg-sky-500/20 px-1 py-0.5 text-[9px] font-bold text-sky-300">BOT</span>
                    </div>
                    <div className="text-[11px] text-emerald-400">bot • official assistant</div>
                  </div>
                </div>
                <div className="text-[11px] text-muted">Telegram Messenger</div>
              </div>

              {/* Chat Stream */}
              <div className="space-y-4 p-5 bg-ink-950/70 min-h-[320px]">
                {active.chatHistory.map((msg, i) => (
                  <div
                    key={i}
                    className={cn(
                      'flex flex-col max-w-[85%]',
                      msg.role === 'user' ? 'ml-auto items-end' : 'mr-auto items-start'
                    )}
                  >
                    <div
                      className={cn(
                        'rounded-2xl px-4 py-2.5 text-xs shadow-sm leading-relaxed whitespace-pre-wrap',
                        msg.role === 'user'
                          ? 'rounded-br-xs bg-sky-600 text-white'
                          : 'rounded-bl-xs bg-ink-800 text-gray-200 border border-ink-700/80'
                      )}
                    >
                      {msg.text}
                    </div>

                    {msg.buttons && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5 w-full">
                        {msg.buttons.map((btn, bi) => (
                          <div
                            key={bi}
                            className="rounded-lg border border-sky-500/40 bg-sky-950/50 px-3 py-1.5 text-[11px] font-medium text-sky-200 shadow-sm"
                          >
                            {btn}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Telegram Footer Input Mock */}
              <div className="border-t border-ink-800 bg-ink-850 p-3 flex items-center justify-between text-xs text-muted">
                <span className="text-gray-400 italic">Customers message your Telegram bot directly 24/7...</span>
                <span className="text-[11px] text-sky-400 font-medium">Synced to your dashboard</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
