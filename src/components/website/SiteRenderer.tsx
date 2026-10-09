'use client';

import { useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowRight, CalendarDays, Check, ChevronDown, Clock, HeartPulse, ImageIcon, Mail, MapPin, Mic, Phone, Star, Zap } from 'lucide-react';
import { cn } from '@/lib/utils';
import { mapEmbedUrl, type SiteContent, type TemplateId } from '@/lib/website';

/** Per-template look (APP_SPEC A2): Clarity light, Pulse dark, Serenity warm. */
const LOOKS = {
  clarity: {
    page: 'bg-[#faf6f6] text-gray-900', nav: 'border-b border-gray-200 bg-white', navText: 'text-gray-600', card: 'bg-white border border-gray-100 shadow-sm',
    muted: 'text-gray-500', heading: 'text-gray-900', radius: 'rounded-2xl', section: 'bg-white', alt: 'bg-[#faf6f6]', footer: 'bg-gray-900 text-gray-300',
    hero: 'bg-[#faf6f6]', heroText: 'text-gray-900', heroMuted: 'text-gray-600', input: 'border-gray-200',
  },
  pulse: {
    page: 'bg-[#0b0d17] text-gray-100', nav: 'bg-gradient-to-r from-[#0f1229] to-[#151a3a]', navText: 'text-gray-300', card: 'bg-[#141726] border border-white/5',
    muted: 'text-gray-400', heading: 'text-white', radius: 'rounded-2xl', section: 'bg-[#0b0d17]', alt: 'bg-[#10131f]', footer: 'bg-black text-gray-400',
    hero: 'bg-gradient-to-br from-[#2a0a0e] via-[#120608] to-black', heroText: 'text-white', heroMuted: 'text-gray-400', input: 'border-white/10',
  },
  serenity: {
    page: 'bg-[#f7f3f0] text-[#3b2a24]', nav: 'bg-white', navText: 'text-[#6b5a52]', card: 'bg-white border border-[#efe6df] shadow-sm',
    muted: 'text-[#8a7a72]', heading: 'text-[#2f211c]', radius: 'rounded-3xl', section: 'bg-[#f7f3f0]', alt: 'bg-white', footer: 'bg-[#3b2a24] text-[#d8c9c0]',
    hero: 'bg-[#f7f3f0]', heroText: 'text-[#2f211c]', heroMuted: 'text-[#6b5a52]', input: 'border-[#efe6df]',
  },
} as const;

const FONT_STACK: Record<string, string> = {
  Inter: 'Inter, ui-sans-serif, system-ui, sans-serif', Poppins: 'Poppins, ui-sans-serif, system-ui, sans-serif',
  Georgia: 'Georgia, ui-serif, serif', 'Playfair Display': '"Playfair Display", Georgia, ui-serif, serif',
};

export type SiteProps = {
  template: TemplateId; primary: string; secondary: string; font: string; content: SiteContent; businessName: string;
  bookLabel: string; preview?: boolean; onBook?: () => void;
};

function Photo({ src, label, className, preview }: { src: string; label: string; className?: string; preview?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element -- local uploads
  if (src) return <img src={src} alt="" className={cn('h-full w-full object-cover', className)} />;
  return (
    <div className={cn('flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-black/5 to-black/10 text-current opacity-60', className)}>
      <ImageIcon className="h-8 w-8" />
      {preview && <span className="text-xs">{label}</span>}
    </div>
  );
}

function Eyebrow({ children, color }: { children: ReactNode; color: string }) {
  return <div className="text-xs font-bold uppercase tracking-[0.2em]" style={{ color }}>{children}</div>;
}

/** The whole website for one template. Used by the builder preview and /sites/{slug}. */
export function SiteRenderer({ template, primary, secondary, font, content: c, businessName, bookLabel, preview = false, onBook }: SiteProps) {
  const look = LOOKS[template];
  const [faq, setFaq] = useState<number | null>(0);
  const tel = c.contact.phone ? `tel:${c.contact.phone.replace(/[^\d+]/g, '')}` : undefined;
  const map = mapEmbedUrl(c.contact.map);
  const name = c.title || businessName;
  const primaryButton: CSSProperties = { backgroundColor: primary };
  const links = ['Services', 'About', 'Team', template === 'clarity' ? null : template === 'pulse' ? 'Testimonials' : 'Reviews', 'Contact'].filter(Boolean) as string[];
  const id = (label: string) => (preview ? undefined : label.toLowerCase());
  const href = (label: string) => (preview ? undefined : `#${label.toLowerCase() === 'reviews' || label.toLowerCase() === 'testimonials' ? 'testimonials' : label.toLowerCase()}`);
  const stats = [[`${c.hero.years}+`, 'Years Experience'], [`${Number(c.hero.clients) >= 1000 ? `${Math.round(Number(c.hero.clients) / 1000)}k` : c.hero.clients}+`, template === 'serenity' ? 'Happy Clients' : 'Clients Served'], [`${c.hero.satisfaction}%`, 'Satisfaction']];

  const logo = (
    <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden text-sm font-bold text-white', template === 'serenity' ? 'rounded-full' : 'rounded-lg')} style={primaryButton}>
      {/* eslint-disable-next-line @next/next/no-img-element -- local uploads */}
      {c.logo ? <img src={c.logo} alt="" className="h-full w-full object-cover" /> : template === 'pulse' ? <HeartPulse className="h-5 w-5" /> : name[0]}
    </span>
  );

  return (
    <div className={cn('min-h-full', look.page)} style={{ fontFamily: FONT_STACK[font] ?? FONT_STACK.Inter }}>
      <nav className={cn('sticky top-0 z-20', look.nav)}>
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-5 py-3">
          {logo}
          <span className={cn('truncate font-bold', template === 'pulse' ? 'text-white' : '')} style={template === 'pulse' ? undefined : { color: primary }}>{name}</span>
          <div className={cn('ml-auto hidden items-center gap-5 text-sm md:flex', look.navText)}>
            {links.map(label => <a key={label} href={href(label)} className="hover:opacity-70">{label}</a>)}
          </div>
          <a href={tel} className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white md:ml-0" style={primaryButton}>
            <Phone className="h-3.5 w-3.5" /> {template === 'pulse' ? 'Call Now' : c.contact.phone}
          </a>
        </div>
      </nav>

      {/* Hero */}
      <header className={cn('px-5 py-16', look.hero)}>
        <div className="mx-auto grid max-w-6xl items-center gap-10 md:grid-cols-2">
          <div>
            <span className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold', template === 'pulse' ? 'bg-white/10 text-white' : 'bg-white shadow-sm')} style={template === 'pulse' ? undefined : { color: primary }}>
              {template === 'serenity' ? <><Star className="h-3.5 w-3.5 fill-current" /> Trusted by thousands of clients</> : template === 'pulse' ? <><span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: secondary }} /> NOW ACCEPTING CLIENTS</> : 'Now Accepting New Clients'}
            </span>
            <h1 className={cn('mt-5 font-bold leading-tight', template === 'pulse' ? 'text-5xl md:text-6xl' : 'text-4xl md:text-5xl', look.heroText)}>{c.hero.headline}</h1>
            <p className={cn('mt-5 text-lg', look.heroMuted)}>{c.hero.subheadline}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button type="button" onClick={onBook} className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white shadow-lg" style={primaryButton}>
                {template === 'serenity' ? bookLabel : c.hero.ctaPrimary} <ArrowRight className="h-4 w-4" />
              </button>
              {template === 'serenity' ? (
                <a href={href('Services')} className={cn('inline-flex items-center rounded-full border px-6 py-3 text-sm font-semibold', look.input)}>View Services</a>
              ) : (
                <a href={tel} className={cn('inline-flex items-center gap-2 rounded-full border px-6 py-3 text-sm font-semibold', template === 'pulse' ? 'border-white/30 text-white' : look.input)} style={template === 'clarity' ? { color: primary, borderColor: primary } : undefined}>
                  {template === 'pulse' && <Phone className="h-4 w-4" />}{c.hero.ctaSecondary}
                </a>
              )}
            </div>
            <div className={cn('mt-10 flex flex-wrap gap-8 border-t pt-6', template === 'pulse' ? 'border-white/10' : 'border-black/10')}>
              {stats.map(([value, label]) => (
                <div key={label}><div className="text-2xl font-bold" style={{ color: template === 'pulse' ? '#fff' : primary }}>{value}</div><div className={cn('text-xs', look.heroMuted)}>{label}</div></div>
              ))}
            </div>
          </div>
          <div className="relative">
            <div className={cn('overflow-hidden', template === 'pulse' ? 'aspect-[3/4] rounded-3xl bg-white/5 text-white' : template === 'serenity' ? 'aspect-[4/3] rounded-3xl' : 'aspect-[4/3] rounded-2xl')}>
              <Photo src={c.hero.image} label="Upload hero image in editor" preview={preview} />
            </div>
            {template === 'pulse' && (
              <>
                <div className="absolute -left-4 top-8 rounded-xl bg-white px-4 py-3 text-gray-900 shadow-xl">
                  <div className="flex items-center gap-2 text-sm font-semibold"><Mic className="h-4 w-4" style={{ color: primary }} /> AI Voice Assistant</div>
                  <div className="text-xs text-green-600">● 24/7 Available</div>
                </div>
                <div className="absolute -right-3 bottom-10 rounded-xl bg-white px-4 py-3 text-gray-900 shadow-xl">
                  <div className="flex items-center gap-2 text-sm font-semibold"><Zap className="h-4 w-4" style={{ color: primary }} /> Quick Booking</div>
                  <div className="text-xs text-gray-500">Same day available</div>
                </div>
              </>
            )}
            {template === 'serenity' && (
              <div className="absolute -bottom-6 -left-4 space-y-2">
                <div className="rounded-2xl bg-white px-4 py-3 shadow-lg"><div className="flex items-center gap-2 text-sm font-semibold text-[#2f211c]"><Mic className="h-4 w-4" style={{ color: primary }} /> AI Voice Assistant</div><div className="text-xs text-[#8a7a72]">24/7 instant booking &amp; guidance</div></div>
                <div className="inline-block rounded-2xl px-4 py-3 text-white shadow-lg" style={primaryButton}><div className="text-xl font-bold">A+</div><div className="text-[11px] opacity-80">Accreditation Rating</div></div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Services */}
      <section id={id('Services')} className={cn('px-5 py-20', look.alt)}>
        <div className="mx-auto max-w-6xl">
          <div className="text-center"><Eyebrow color={primary}>What we offer</Eyebrow>
            <h2 className={cn('mt-2 text-3xl font-bold', look.heading)}>{template === 'serenity' ? 'Our Specialties' : 'Our Services'}</h2>
            <p className={cn('mx-auto mt-3 max-w-xl', look.muted)}>Comprehensive services delivered with warmth and precision by our dedicated team.</p></div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {c.services.map((service, index) => (
              <div key={index} className={cn('flex flex-col p-6', look.card, look.radius)}>
                <span className="flex h-12 w-12 items-center justify-center rounded-xl text-2xl" style={{ backgroundColor: `${primary}18` }}>{service.icon || '•'}</span>
                <h3 className={cn('mt-4 font-bold', look.heading)}>{service.name}</h3>
                <p className={cn('mt-2 flex-1 text-sm', look.muted)}>{service.description}</p>
                <div className={cn('mt-5 flex items-center justify-between border-t pt-4 text-sm', template === 'pulse' ? 'border-white/10' : 'border-black/5')}>
                  <span className={cn('inline-flex items-center gap-1', look.muted)}><Clock className="h-3.5 w-3.5" />{service.duration}</span>
                  <span className="font-bold" style={{ color: primary }}>{service.price}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* About */}
      <section id={id('About')} className={cn('px-5 py-20', look.section)}>
        <div className="mx-auto grid max-w-6xl items-center gap-12 md:grid-cols-2">
          <div className="relative">
            <div className={cn('aspect-[4/3] overflow-hidden', look.radius)}><Photo src={c.about.image} label="Upload about photo in editor" preview={preview} /></div>
            <div className="absolute -bottom-5 -right-3 rounded-2xl bg-white px-5 py-3 text-gray-900 shadow-xl"><div className="text-2xl font-bold" style={{ color: primary }}>{stats[1][0]}</div><div className="text-xs text-gray-500">Clients served</div></div>
          </div>
          <div>
            <Eyebrow color={primary}>About us</Eyebrow>
            <h2 className={cn('mt-2 text-3xl font-bold', look.heading)}>Why clients choose {name}</h2>
            <p className={cn('mt-4', look.muted)}>{c.about.mission}</p>
            {c.about.story && <p className={cn('mt-3', look.muted)}>{c.about.story}</p>}
            <ul className="mt-6 grid gap-2 sm:grid-cols-2">
              {c.about.badges.map(badge => <li key={badge} className="flex items-center gap-2 text-sm"><Check className="h-4 w-4 shrink-0" style={{ color: primary }} />{badge}</li>)}
            </ul>
          </div>
        </div>
      </section>

      {/* Team */}
      {c.team.length > 0 && (
        <section id={id('Team')} className={cn('px-5 py-20', look.alt)}>
          <div className="mx-auto max-w-6xl">
            <div className="text-center"><Eyebrow color={primary}>Our team</Eyebrow><h2 className={cn('mt-2 text-3xl font-bold', look.heading)}>Meet Our Team</h2>
              <p className={cn('mx-auto mt-3 max-w-xl', look.muted)}>Our people bring warmth, expertise, and dedication to every visit.</p></div>
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {c.team.map((member, index) => (
                <div key={index} className={cn('overflow-hidden', look.card, look.radius)}>
                  <div className="flex h-36 items-center justify-center" style={{ backgroundColor: `${primary}1f` }}>
                    <span className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full text-2xl font-bold text-white" style={primaryButton}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- local uploads */}
                      {member.photo ? <img src={member.photo} alt="" className="h-full w-full object-cover" /> : member.name[0]}
                    </span>
                  </div>
                  <div className="p-5 text-center">
                    <div className="text-xs font-semibold uppercase tracking-wide" style={{ color: primary }}>{member.role}</div>
                    <div className={cn('mt-1 text-lg font-bold', look.heading)}>{member.name}</div>
                    <p className={cn('mt-2 text-sm', look.muted)}>{member.bio}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Testimonials */}
      {c.testimonials.length > 0 && (
        <section id={id('Testimonials')} className={cn('px-5 py-20', look.section)}>
          <div className="mx-auto max-w-6xl">
            <div className="text-center"><Eyebrow color={primary}>Client stories</Eyebrow><h2 className={cn('mt-2 text-3xl font-bold', look.heading)}>Words from Our Clients</h2></div>
            <div className="mt-10 grid gap-5 md:grid-cols-3">
              {c.testimonials.map((review, index) => (
                <figure key={index} className={cn('p-6', look.card, look.radius)}>
                  <div className="flex gap-0.5 text-amber-400">{Array.from({ length: review.rating }, (_, star) => <Star key={star} className="h-4 w-4 fill-current" />)}</div>
                  <blockquote className={cn('mt-3 italic', look.muted)}>“{review.quote}”</blockquote>
                  <figcaption className="mt-5 flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold text-white" style={primaryButton}>{review.name[0]}</span>
                    <span><span className={cn('block text-sm font-semibold', look.heading)}>{review.name}</span><span className={cn('block text-xs', look.muted)}>{review.type}</span></span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Partners */}
      {c.partners.length > 0 && (
        <section className={cn('px-5 py-12', look.alt)}>
          <div className="mx-auto max-w-6xl text-center">
            <Eyebrow color={primary}>Our partners &amp; lenders</Eyebrow>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {c.partners.map(partner => <span key={partner} className={cn('inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm', look.card)}><Check className="h-4 w-4" style={{ color: primary }} />{partner}</span>)}
            </div>
          </div>
        </section>
      )}

      {/* FAQ */}
      {c.faqs.length > 0 && (
        <section className={cn('px-5 py-20', look.section)}>
          <div className="mx-auto max-w-3xl">
            <div className="text-center"><Eyebrow color={primary}>FAQ</Eyebrow><h2 className={cn('mt-2 text-3xl font-bold', look.heading)}>Frequently Asked Questions</h2></div>
            <div className="mt-8 space-y-3">
              {c.faqs.map((item, index) => (
                <div key={index} className={cn('overflow-hidden', look.card, 'rounded-2xl')}>
                  <button type="button" onClick={() => setFaq(faq === index ? null : index)} className={cn('flex w-full items-center justify-between gap-4 p-5 text-left font-semibold', look.heading)}>
                    {item.question}
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: `${primary}1f`, color: primary }}><ChevronDown className={cn('h-4 w-4 transition', faq === index && 'rotate-180')} /></span>
                  </button>
                  {faq === index && <p className={cn('px-5 pb-5 text-sm', look.muted)}>{item.answer}</p>}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Contact */}
      <section id={id('Contact')} className={cn('px-5 py-20', look.alt)}>
        <div className="mx-auto max-w-6xl">
          <div className="text-center"><Eyebrow color={primary}>Get in touch</Eyebrow><h2 className={cn('mt-2 text-3xl font-bold', look.heading)}>We&apos;d Love to Hear from You</h2>
            <p className={cn('mx-auto mt-3 max-w-xl', look.muted)}>Reach out to schedule a visit or ask us anything — our friendly team is always here.</p></div>
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            <div className="space-y-3">
              {[[Phone, 'Phone', c.contact.phone], [Mail, 'Email', c.contact.email], [MapPin, 'Address', c.contact.address], [Clock, 'Hours', c.contact.hours]].map(([Icon, label, value]) => {
                const IconTag = Icon as typeof Phone;
                return (
                  <div key={label as string} className={cn('flex items-start gap-4 p-4', look.card, 'rounded-2xl')}>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ backgroundColor: `${primary}18`, color: primary }}><IconTag className="h-5 w-5" /></span>
                    <div><div className={cn('text-[11px] font-bold uppercase tracking-wider', look.muted)}>{label as string}</div><div className={cn('text-sm', look.heading)}>{value as string}</div></div>
                  </div>
                );
              })}
              <button type="button" onClick={onBook} className="flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-sm font-semibold text-white" style={primaryButton}>
                <CalendarDays className="h-4 w-4" /> Schedule a{/^[aeiou]/i.test(bookLabel.replace(/^Book an? /i, '')) ? 'n' : ''} {bookLabel.replace(/^Book an? /i, '')}
              </button>
            </div>
            <div className={cn('min-h-[320px] overflow-hidden', look.card, 'rounded-2xl')}>
              {map ? <iframe title="Map" src={map} className="h-full min-h-[320px] w-full border-0" loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
                : <div className={cn('flex h-full min-h-[320px] flex-col items-center justify-center gap-2 text-sm', look.muted)}><MapPin className="h-8 w-8" />{preview ? 'Add Google Maps embed URL in contact settings' : c.contact.address}</div>}
            </div>
          </div>
        </div>
      </section>

      <footer className={cn('px-5 py-12', look.footer)}>
        <div className="mx-auto flex max-w-6xl flex-wrap items-start justify-between gap-8">
          <div>
            <div className="flex items-center gap-3">{logo}<span className="font-bold text-white">{name}</span></div>
            <p className="mt-3 max-w-xs text-sm italic opacity-80">{c.footer.tagline}</p>
          </div>
          <div className="flex gap-6 text-sm">{['Services', 'About', 'Contact'].map(label => <a key={label} href={href(label)} className="hover:text-white">{label}</a>)}</div>
        </div>
        <div className="mx-auto mt-8 max-w-6xl border-t border-white/10 pt-6 text-xs opacity-70">© {new Date().getFullYear()} {name} · All rights reserved</div>
      </footer>
    </div>
  );
}
