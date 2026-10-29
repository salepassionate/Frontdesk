'use client';

import { use, useEffect, useState, useMemo } from 'react';
import { BRAND } from '@/config/brand';
import { brandStyle, type Brand } from '@/lib/brand';
import {
  Calendar, Check, ChevronRight, Clock, MapPin, Package, Phone,
  Search, ShoppingBag, Sparkles, User, X, AlertCircle, Copy, CheckCircle2,
  ExternalLink, ArrowLeft, Send
} from 'lucide-react';

type Business = {
  id: string;
  name: string;
  slug: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  logoUrl: string;
  currency: string;
  industryId: string;
  customTerms: Record<string, string>;
  telegramBotUsername?: string;
  brand?: Brand;
};

type CatalogItem = {
  id: string;
  title: string;
  description: string;
  price: string;
  price_max: string | null;
  price_type: string;
  category: string;
  status: string;
  images: string[];
  features: string[];
  details: unknown;
  deposit_amount: string | null;
  is_featured: boolean;
};

type Service = {
  id: string;
  name: string;
  description: string;
  price: string;
  duration_minutes: number;
};

type OrderItem = {
  item: CatalogItem;
  quantity: number;
};

type PaymentInstructions = { telebirrPhone?: string; cbeAccount?: string };
type OrderActivity = { id: string; order_number: string; status: string; purchase_price: number | string; created_at: string; notes: string };
type AppointmentActivity = { id: string; service_name: string; status: string; scheduled_at: string };

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        ready: () => void;
        expand: () => void;
        close: () => void;
        initData: string;
        initDataUnsafe?: {
          user?: {
            id: number;
            first_name: string;
            last_name?: string;
            username?: string;
            language_code?: string;
          };
        };
        themeParams?: Record<string, string>;
        HapticFeedback?: {
          impactOccurred: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void;
          notificationOccurred: (type: 'error' | 'success' | 'warning') => void;
          selectionChanged: () => void;
        };
        MainButton?: {
          text: string;
          color: string;
          textColor: string;
          isVisible: boolean;
          isActive: boolean;
          show: () => void;
          hide: () => void;
          enable: () => void;
          disable: () => void;
          setText: (text: string) => void;
          onClick: (fn: () => void) => void;
          offClick: (fn: () => void) => void;
        };
      };
    };
  }
}

const ADDIS_SUBCITIES = [
  'Bole', 'Kazanchis', 'Ayat / CMC', 'Sarbet', 'Piassa', 
  'Megenagna', 'Gotera', 'Old Airport', 'Merkato', 'Summit', 'Lebu'
];

export default function TelegramMiniAppPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);

  // Core state
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [business, setBusiness] = useState<Business | null>(null);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<'catalog' | 'book' | 'activity'>('catalog');

  // Telegram User context
  const [tgUser, setTgUser] = useState<{ id?: number; first_name?: string; username?: string }>({
    first_name: 'Customer',
  });
  const [initData, setInitData] = useState('');

  // Catalog filtering
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedItem, setSelectedItem] = useState<CatalogItem | null>(null);

  // Cart / Order state
  const [cart, setCart] = useState<OrderItem[]>([]);
  const [showCheckout, setShowCheckout] = useState(false);
  const [deliveryType, setDeliveryType] = useState<'delivery' | 'pickup'>('delivery');
  const [subcity, setSubcity] = useState('Bole');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'telebirr' | 'cbe' | 'cash'>('telebirr');
  const [orderSubmitting, setOrderSubmitting] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState<{
    orderNumber: string;
    totalPrice: number;
    paymentInstructions: PaymentInstructions;
  } | null>(null);

  // Booking state
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [selectedDateIndex, setSelectedDateIndex] = useState(0);
  const [selectedTimeSlot, setSelectedTimeSlot] = useState('02:00 PM');
  const [bookingNotes, setBookingNotes] = useState('');
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [bookingSuccess, setBookingSuccess] = useState<string | null>(null);

  // Activity state
  const [activity, setActivity] = useState<{ orders: OrderActivity[]; appointments: AppointmentActivity[] }>({ orders: [], appointments: [] });
  const [copiedAccount, setCopiedAccount] = useState<string | null>(null);

  // Generate 6 upcoming days
  const upcomingDays = useMemo(() => {
    const days = [];
    const today = new Date();
    for (let i = 0; i < 6; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + i);
      days.push({
        dayName: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-US', { weekday: 'short' }),
        dateNum: d.getDate(),
        month: d.toLocaleDateString('en-US', { month: 'short' }),
        fullDate: d,
      });
    }
    return days;
  }, []);

  const timeSlots = ['09:30 AM', '11:00 AM', '02:00 PM', '03:30 PM', '05:00 PM'];

  // Initialize Telegram WebApp
  useEffect(() => {
    if (typeof window !== 'undefined' && window.Telegram?.WebApp) {
      const tg = window.Telegram.WebApp;
      tg.ready();
      tg.expand();
      if (tg.initData) setInitData(tg.initData);
      if (tg.initDataUnsafe?.user) {
        setTgUser(tg.initDataUnsafe.user);
      }
    }
  }, []);

  // Fetch Business Data
  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const res = await fetch(`/api/twa/${slug}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load business');
        setBusiness(data.business);
        setCatalog(data.catalog || []);
        setServices(data.services || []);
        setCategories(data.categories || []);
        if (data.services?.length > 0) {
          setSelectedService(data.services[0]);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Something went wrong');
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [slug]);

  // Load Activity when tab changes to activity
  useEffect(() => {
    if (activeTab === 'activity') {
      fetch(`/api/twa/${slug}/activity?initData=${encodeURIComponent(initData)}`)
        .then(r => r.json())
        .then(data => {
          if (data.success) {
            setActivity({ orders: data.orders || [], appointments: data.appointments || [] });
          }
        })
        .catch(() => undefined);
    }
  }, [activeTab, slug, initData]);

  // Filtered Catalog
  const filteredCatalog = useMemo(() => {
    return catalog.filter(item => {
      const matchesCat = selectedCategory === 'all' || item.category === selectedCategory;
      const matchesSearch = !searchQuery || 
        item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.description.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCat && matchesSearch;
    });
  }, [catalog, selectedCategory, searchQuery]);

  // Cart total
  const cartTotal = useMemo(() => {
    return cart.reduce((sum, item) => sum + Number(item.item.price || 0) * item.quantity, 0);
  }, [cart]);

  const cartItemCount = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.quantity, 0);
  }, [cart]);

  // Add to cart helper
  function addToCart(item: CatalogItem) {
    if (typeof window !== 'undefined' && window.Telegram?.WebApp?.HapticFeedback) {
      window.Telegram.WebApp.HapticFeedback.impactOccurred('medium');
    }
    setCart(prev => {
      const existing = prev.find(i => i.item.id === item.id);
      if (existing) {
        return prev.map(i => i.item.id === item.id ? { ...i, quantity: i.quantity + 1 } : i);
      }
      return [...prev, { item, quantity: 1 }];
    });
  }

  function removeFromCart(itemId: string) {
    setCart(prev => prev.filter(i => i.item.id !== itemId));
  }

  // Handle Checkout Submission
  async function handlePlaceOrder() {
    if (cart.length === 0) return;
    try {
      setOrderSubmitting(true);
      const res = await fetch(`/api/twa/${slug}/order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: cart.map(i => ({
            itemId: i.item.id,
            title: i.item.title,
            price: i.item.price,
            quantity: i.quantity,
          })),
          deliveryType,
          deliveryAddress: deliveryType === 'delivery' ? `${subcity}: ${deliveryAddress}` : 'Pickup',
          city: 'Addis Ababa',
          phone,
          customerName: tgUser.first_name || 'Telegram Customer',
          paymentMethod,
          initData,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to place order');

      if (typeof window !== 'undefined' && window.Telegram?.WebApp?.HapticFeedback) {
        window.Telegram.WebApp.HapticFeedback.notificationOccurred('success');
      }

      setOrderSuccess({
        orderNumber: data.orderNumber,
        totalPrice: data.totalPrice,
        paymentInstructions: data.paymentInstructions,
      });
      setCart([]);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error submitting order');
    } finally {
      setOrderSubmitting(false);
    }
  }

  // Handle Booking Submission
  async function handleBookAppointment() {
    if (!selectedService) return;
    try {
      setBookingSubmitting(true);
      const targetDay = upcomingDays[selectedDateIndex].fullDate;
      const [time, period] = selectedTimeSlot.split(' ');
      const [hStr, mStr] = time.split(':');
      let hours = parseInt(hStr, 10);
      if (period === 'PM' && hours !== 12) hours += 12;
      if (period === 'AM' && hours === 12) hours = 0;
      targetDay.setHours(hours, parseInt(mStr, 10), 0, 0);

      const res = await fetch(`/api/twa/${slug}/book`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          serviceId: selectedService.id,
          serviceName: selectedService.name,
          scheduledAt: targetDay.toISOString(),
          durationMinutes: selectedService.duration_minutes || 30,
          customerName: tgUser.first_name || 'Telegram Client',
          customerPhone: phone,
          notes: bookingNotes,
          initData,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to book appointment');

      if (typeof window !== 'undefined' && window.Telegram?.WebApp?.HapticFeedback) {
        window.Telegram.WebApp.HapticFeedback.notificationOccurred('success');
      }

      setBookingSuccess(data.message);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error booking');
    } finally {
      setBookingSubmitting(false);
    }
  }

  function copyToClipboard(text: string, key: string) {
    navigator.clipboard.writeText(text);
    setCopiedAccount(key);
    if (typeof window !== 'undefined' && window.Telegram?.WebApp?.HapticFeedback) {
      window.Telegram.WebApp.HapticFeedback.impactOccurred('light');
    }
    setTimeout(() => setCopiedAccount(null), 2500);
  }

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
        <div className="relative mb-4 h-12 w-12">
          <div className="absolute inset-0 rounded-full border-2 border-emerald-500/20 animate-ping" />
          <div className="h-12 w-12 rounded-full border-2 border-emerald-500 border-t-transparent animate-spin" />
        </div>
        <div className="text-sm font-medium text-gray-300">Loading Telegram Shop...</div>
        <div className="mt-1 text-xs text-gray-500">Connecting to front desk</div>
      </div>
    );
  }

  if (error || !business) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
        <AlertCircle className="mb-3 h-10 w-10 text-red-400" />
        <h2 className="text-base font-semibold text-white">Storefront Unavailable</h2>
        <p className="mt-1 text-xs text-gray-400">{error || 'This business does not exist or has closed.'}</p>
      </div>
    );
  }

  const shopName = business.brand?.display_name || business.name;
  const shopLogo = business.brand?.logo_url || business.logoUrl;
  const shopTagline = business.brand?.tagline;
  const accentColor = business.brand?.accent || '#10b981';

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col pb-28 pt-2" style={brandStyle(business.brand)}>
      {/* 1. Header & Brand Card */}
      <header className="sticky top-0 z-20 border-b border-white/[0.06] bg-[#080a0f]/90 px-4 py-3 backdrop-blur-md">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {shopLogo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={shopLogo} alt="" className="h-10 w-10 shrink-0 rounded-xl object-contain bg-white/5 border border-white/10" />
            ) : (
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border font-bold text-base shadow-sm"
                style={{
                  backgroundColor: `${accentColor}20`,
                  borderColor: `${accentColor}40`,
                  color: accentColor,
                }}
              >
                {shopName.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="truncate text-sm font-bold text-white tracking-tight">{shopName}</h1>
                <span className="flex h-1.5 w-1.5 rounded-full animate-pulse" style={{ backgroundColor: accentColor }} />
              </div>
              <div className="flex items-center gap-2 text-[11px] text-gray-400">
                <span className="truncate">{shopTagline || business.city || 'Addis Ababa'}</span>
                <span>•</span>
                <span className="font-medium" style={{ color: accentColor }}>{business.currency}</span>
              </div>
            </div>
          </div>

          {/* Quick Telegram User Badge */}
          <div className="flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-gray-300">
            <User className="h-3 w-3 text-emerald-400" />
            <span className="max-w-[70px] truncate">{tgUser.first_name}</span>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-3 grid grid-cols-3 gap-1 rounded-xl bg-white/[0.04] p-1 border border-white/[0.06]">
          <button
            onClick={() => setActiveTab('catalog')}
            style={activeTab === 'catalog' ? { backgroundColor: accentColor } : undefined}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
              activeTab === 'catalog'
                ? 'text-black shadow-sm font-bold'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            <span>Catalog</span>
            {cartItemCount > 0 && (
              <span className="ml-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-black text-[9px] font-bold text-white">
                {cartItemCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('book')}
            style={activeTab === 'book' ? { backgroundColor: accentColor } : undefined}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
              activeTab === 'book'
                ? 'text-black shadow-sm font-bold'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            <Calendar className="h-3.5 w-3.5" />
            <span>Book Visit</span>
          </button>

          <button
            onClick={() => setActiveTab('activity')}
            style={activeTab === 'activity' ? { backgroundColor: accentColor } : undefined}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
              activeTab === 'activity'
                ? 'text-black shadow-sm font-bold'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            <Package className="h-3.5 w-3.5" />
            <span>My Orders</span>
          </button>
        </div>
      </header>

      {/* ========================================================================= */}
      {/* TAB 1: CATALOG / SHOPPING                                                 */}
      {/* ========================================================================= */}
      {activeTab === 'catalog' && (
        <main className="px-4 pt-3">
          {/* Search Bar */}
          <div className="relative mb-3">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder={`Search ${business.customTerms?.inventory || 'catalog'}...`}
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-white/10 bg-white/[0.04] py-2.5 pl-9 pr-3 text-xs text-white placeholder:text-gray-500 focus:border-emerald-500/60 focus:outline-none"
            />
          </div>

          {/* Category Chips */}
          {categories.length > 0 && (
            <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
              <button
                onClick={() => setSelectedCategory('all')}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${
                  selectedCategory === 'all'
                    ? 'border border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                    : 'border border-white/10 bg-white/5 text-gray-400 hover:text-white'
                }`}
              >
                All Items
              </button>
              {categories.map(cat => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${
                    selectedCategory === cat
                      ? 'border border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                      : 'border border-white/10 bg-white/5 text-gray-400 hover:text-white'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}

          {/* Product Grid */}
          {filteredCatalog.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-8 text-center">
              <Package className="mx-auto mb-2 h-8 w-8 text-gray-500" />
              <div className="text-xs text-gray-400">No items match your search.</div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {filteredCatalog.map(item => {
                const inCart = cart.find(c => c.item.id === item.id);
                return (
                  <div
                    key={item.id}
                    className="group flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#0e121b] p-2.5 transition hover:border-emerald-500/40"
                  >
                    <div>
                      {/* Image Thumbnail */}
                      <div
                        onClick={() => setSelectedItem(item)}
                        className="relative mb-2 aspect-square w-full cursor-pointer overflow-hidden rounded-xl bg-black/40"
                      >
                        {item.images?.[0] ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.images[0]}
                            alt={item.title}
                            className="h-full w-full object-cover transition group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-gray-600">
                            <Package className="h-8 w-8" />
                          </div>
                        )}
                        {item.category && (
                          <span className="absolute left-1.5 top-1.5 rounded-md bg-black/60 px-1.5 py-0.5 text-[9px] font-medium text-gray-300 backdrop-blur-sm">
                            {item.category}
                          </span>
                        )}
                      </div>

                      {/* Title & Desc */}
                      <div
                        onClick={() => setSelectedItem(item)}
                        className="cursor-pointer"
                      >
                        <h3 className="line-clamp-1 text-xs font-semibold text-white">{item.title}</h3>
                        <p className="mt-0.5 line-clamp-2 text-[10px] text-gray-400 leading-tight">
                          {item.description || 'Verified catalog item with full warranty & support.'}
                        </p>
                      </div>
                    </div>

                    {/* Price & Action */}
                    <div className="mt-3 flex items-center justify-between border-t border-white/[0.06] pt-2">
                      <div>
                        <div className="text-[10px] text-gray-500">Price</div>
                        <div className="text-xs font-bold" style={{ color: accentColor }}>
                          {Number(item.price).toLocaleString()} <span className="text-[9px] font-normal text-gray-400">ETB</span>
                        </div>
                      </div>

                      <button
                        onClick={() => addToCart(item)}
                        className={`flex h-7 w-7 items-center justify-center rounded-lg transition ${
                          inCart
                            ? 'bg-emerald-500 text-black font-bold'
                            : 'border border-white/20 bg-white/10 text-white hover:bg-emerald-500 hover:text-black hover:border-emerald-500'
                        }`}
                      >
                        {inCart ? inCart.quantity : '+'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </main>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: APPOINTMENT / VISIT BOOKING                                        */}
      {/* ========================================================================= */}
      {activeTab === 'book' && (
        <main className="px-4 pt-3">
          <div className="mb-4 rounded-2xl border border-white/[0.08] bg-[#0e121b] p-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              Schedule {business.customTerms?.appointments || 'Session / Visit'}
            </h2>
            <p className="mt-1 text-[11px] text-gray-400">
              Pick a convenient day & time. Verified immediately without waiting on hold.
            </p>

            {/* Service Selection */}
            {services.length > 0 && (
              <div className="mt-4">
                <label className="text-[11px] font-medium text-gray-300">Select Service / Purpose</label>
                <div className="mt-1.5 space-y-1.5">
                  {services.map(srv => (
                    <div
                      key={srv.id}
                      onClick={() => setSelectedService(srv)}
                      className={`flex cursor-pointer items-center justify-between rounded-xl border p-2.5 transition ${
                        selectedService?.id === srv.id
                          ? 'border-emerald-500/70 bg-emerald-500/10'
                          : 'border-white/10 bg-white/[0.02] hover:border-white/20'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white">{srv.name}</div>
                        <div className="text-[10px] text-gray-400 flex items-center gap-1 mt-0.5">
                          <Clock className="h-3 w-3 text-gray-500" />
                          <span>{srv.duration_minutes} mins</span>
                          {Number(srv.price) > 0 && <span>• {Number(srv.price).toLocaleString()} ETB</span>}
                        </div>
                      </div>
                      <div className={`h-4 w-4 rounded-full border flex items-center justify-center ${
                        selectedService?.id === srv.id ? 'border-emerald-500 bg-emerald-500 text-black' : 'border-gray-600'
                      }`}>
                        {selectedService?.id === srv.id && <Check className="h-3 w-3" />}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 6-Day Calendar Bar */}
            <div className="mt-4">
              <label className="text-[11px] font-medium text-gray-300">Choose Day</label>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                {upcomingDays.map((day, idx) => (
                  <button
                    key={idx}
                    onClick={() => setSelectedDateIndex(idx)}
                    className={`flex flex-col items-center justify-center rounded-xl border py-2 transition ${
                      selectedDateIndex === idx
                        ? 'border-emerald-500 bg-emerald-500 text-black font-bold shadow-sm'
                        : 'border-white/10 bg-white/[0.03] text-gray-400 hover:text-white'
                    }`}
                  >
                    <span className="text-[10px]">{day.dayName}</span>
                    <span className="text-sm">{day.dateNum}</span>
                    <span className="text-[9px] opacity-80">{day.month}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Time Slot Picker */}
            <div className="mt-4">
              <label className="text-[11px] font-medium text-gray-300">Available Time</label>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {timeSlots.map(slot => (
                  <button
                    key={slot}
                    onClick={() => setSelectedTimeSlot(slot)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                      selectedTimeSlot === slot
                        ? 'border-emerald-500/80 bg-emerald-500/20 text-emerald-300'
                        : 'border-white/10 bg-white/[0.02] text-gray-400 hover:text-white'
                    }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </div>

            {/* Phone & Notes */}
            <div className="mt-4 space-y-2">
              <div>
                <label className="text-[11px] font-medium text-gray-300">Your Phone Number</label>
                <div className="mt-1 flex rounded-xl border border-white/10 bg-white/[0.03] overflow-hidden">
                  <span className="flex items-center px-3 text-xs text-gray-500 border-r border-white/10">+251</span>
                  <input
                    type="tel"
                    placeholder="911 234 567"
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    className="w-full bg-transparent px-3 py-2 text-xs text-white placeholder:text-gray-500 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-medium text-gray-300">Special Notes (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. interested in 2-bedroom unit or specific model"
                  value={bookingNotes}
                  onChange={e => setBookingNotes(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-white/[0.03] p-2 text-xs text-white placeholder:text-gray-500 outline-none"
                />
              </div>
            </div>

            {/* Submit Button */}
            <button
              onClick={handleBookAppointment}
              disabled={bookingSubmitting}
              className="mt-5 w-full rounded-xl bg-emerald-500 py-3 text-xs font-bold text-black transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {bookingSubmitting ? 'Confirming...' : `Confirm ${business.customTerms?.appointment || 'Booking'}`}
            </button>

            {bookingSuccess && (
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                <span>{bookingSuccess}</span>
              </div>
            )}
          </div>
        </main>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: MY ACTIVITY & ORDERS                                               */}
      {/* ========================================================================= */}
      {activeTab === 'activity' && (
        <main className="px-4 pt-3">
          <div className="space-y-4">
            {/* Payment Account Cards */}
            <div className="rounded-2xl border border-white/[0.08] bg-[#0e121b] p-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                <span>Direct Payment Accounts</span>
              </h3>
              <p className="mt-1 text-[11px] text-gray-400">
                Transfer directly via Telebirr or CBE. Tap to copy the account numbers:
              </p>

              <div className="mt-3 space-y-2">
                {/* Telebirr */}
                <div className="flex items-center justify-between rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-2.5">
                  <div>
                    <div className="text-[10px] font-bold text-emerald-400 uppercase">Telebirr / ቴሌብር</div>
                    <div className="font-mono text-xs font-semibold text-white">{business.phone || '0911000000'}</div>
                    <div className="text-[9px] text-gray-400">{business.name}</div>
                  </div>
                  <button
                    onClick={() => copyToClipboard(business.phone || '0911000000', 'telebirr')}
                    className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/10 px-2 py-1 text-[10px] font-medium text-white hover:bg-white/20"
                  >
                    {copiedAccount === 'telebirr' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedAccount === 'telebirr' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>

                {/* CBE Bank */}
                <div className="flex items-center justify-between rounded-xl border border-blue-500/20 bg-blue-500/5 p-2.5">
                  <div>
                    <div className="text-[10px] font-bold text-blue-400 uppercase">CBE / የኢትዮጵያ ንግድ ባንክ</div>
                    <div className="font-mono text-xs font-semibold text-white">1000289192841</div>
                    <div className="text-[9px] text-gray-400">{business.name}</div>
                  </div>
                  <button
                    onClick={() => copyToClipboard('1000289192841', 'cbe')}
                    className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/10 px-2 py-1 text-[10px] font-medium text-white hover:bg-white/20"
                  >
                    {copiedAccount === 'cbe' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    <span>{copiedAccount === 'cbe' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Active Orders List */}
            <div className="rounded-2xl border border-white/[0.08] bg-[#0e121b] p-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-300">Recent Orders</h3>
              {activity.orders.length === 0 ? (
                <div className="py-6 text-center text-xs text-gray-500">No active orders found.</div>
              ) : (
                <div className="mt-3 space-y-2">
                  {activity.orders.map(ord => (
                    <div key={ord.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-white">#{ord.order_number}</span>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          ord.status === 'confirmed' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
                        }`}>
                          {ord.status.toUpperCase()}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-xs text-gray-400">
                        <span>Total: <b className="text-white">{Number(ord.purchase_price).toLocaleString()} ETB</b></span>
                        <span className="text-[10px] text-gray-500">{new Date(ord.created_at).toLocaleDateString()}</span>
                      </div>
                      <div className="mt-1 text-[10px] text-gray-400 truncate">{ord.notes}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Upcoming Appointments */}
            <div className="rounded-2xl border border-white/[0.08] bg-[#0e121b] p-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-300">Upcoming Appointments</h3>
              {activity.appointments.length === 0 ? (
                <div className="py-6 text-center text-xs text-gray-500">No appointments scheduled.</div>
              ) : (
                <div className="mt-3 space-y-2">
                  {activity.appointments.map(app => (
                    <div key={app.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-white">{app.service_name}</span>
                        <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
                          {app.status.toUpperCase()}
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] text-gray-400 flex items-center gap-1">
                        <Calendar className="h-3 w-3 text-emerald-400" />
                        <span>{new Date(app.scheduled_at).toLocaleString()}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </main>
      )}

      {/* ========================================================================= */}
      {/* FLOATING CART BAR                                                         */}
      {/* ========================================================================= */}
      {cart.length > 0 && !showCheckout && !orderSuccess && (
        <div className="fixed bottom-3 inset-x-3 max-w-md mx-auto z-30">
          <button
            onClick={() => setShowCheckout(true)}
            style={{ backgroundColor: accentColor }}
            className="flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-black shadow-lg transition hover:brightness-110"
          >
            <div className="flex items-center gap-2 font-bold text-xs">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-black text-[10px] font-extrabold" style={{ color: accentColor }}>
                {cartItemCount}
              </span>
              <span>Review Fragrance Order</span>
            </div>
            <div className="flex items-center gap-1 text-xs font-extrabold">
              <span>{cartTotal.toLocaleString()} ETB</span>
              <ChevronRight className="h-4 w-4" />
            </div>
          </button>
        </div>
      )}

      {/* ========================================================================= */}
      {/* CHECKOUT MODAL DRAWER                                                     */}
      {/* ========================================================================= */}
      {showCheckout && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-sm p-2">
          <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#0c1017] p-5 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <h3 className="text-sm font-bold text-white">Complete Your Order</h3>
              <button
                onClick={() => setShowCheckout(false)}
                className="rounded-full p-1 text-gray-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Cart Items List */}
            <div className="mt-3 divide-y divide-white/[0.06] max-h-40 overflow-y-auto pr-1">
              {cart.map(c => (
                <div key={c.item.id} className="flex items-center justify-between py-2 text-xs">
                  <div className="min-w-0 flex-1 pr-2">
                    <div className="truncate font-medium text-white">{c.item.title}</div>
                    <div className="text-[10px] text-gray-400">
                      {c.quantity} × {Number(c.item.price).toLocaleString()} ETB
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-emerald-400">
                      {(Number(c.item.price) * c.quantity).toLocaleString()} ETB
                    </span>
                    <button
                      onClick={() => removeFromCart(c.item.id)}
                      className="text-gray-500 hover:text-red-400"
                    >
                      ×
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Delivery Option */}
            <div className="mt-4">
              <label className="text-[11px] font-medium text-gray-300">Delivery or Pickup</label>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setDeliveryType('delivery')}
                  className={`rounded-xl border py-2 text-xs font-semibold transition ${
                    deliveryType === 'delivery'
                      ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                      : 'border-white/10 bg-white/5 text-gray-400'
                  }`}
                >
                  🛵 Addis Delivery
                </button>
                <button
                  type="button"
                  onClick={() => setDeliveryType('pickup')}
                  className={`rounded-xl border py-2 text-xs font-semibold transition ${
                    deliveryType === 'pickup'
                      ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                      : 'border-white/10 bg-white/5 text-gray-400'
                  }`}
                >
                  🏬 Store Pickup
                </button>
              </div>
            </div>

            {/* Subcity Selector */}
            {deliveryType === 'delivery' && (
              <div className="mt-3">
                <label className="text-[11px] font-medium text-gray-300">Subcity / Area</label>
                <select
                  value={subcity}
                  onChange={e => setSubcity(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-white/5 p-2 text-xs text-white outline-none"
                >
                  {ADDIS_SUBCITIES.map(sc => (
                    <option key={sc} value={sc} className="bg-black text-white">{sc}</option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Street landmark, building, house number..."
                  value={deliveryAddress}
                  onChange={e => setDeliveryAddress(e.target.value)}
                  className="mt-2 w-full rounded-xl border border-white/10 bg-white/5 p-2 text-xs text-white placeholder:text-gray-500 outline-none"
                />
              </div>
            )}

            {/* Phone Number */}
            <div className="mt-3">
              <label className="text-[11px] font-medium text-gray-300">Phone for Delivery Contact</label>
              <input
                type="tel"
                placeholder="0911 234 567"
                value={phone}
                onChange={e => setPhone(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-white/5 p-2 text-xs text-white placeholder:text-gray-500 outline-none"
              />
            </div>

            {/* Payment Method */}
            <div className="mt-3">
              <label className="text-[11px] font-medium text-gray-300">Payment Option</label>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5 text-center">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('telebirr')}
                  className={`rounded-xl border py-2 text-[11px] font-bold transition ${
                    paymentMethod === 'telebirr'
                      ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                      : 'border-white/10 bg-white/5 text-gray-400'
                  }`}
                >
                  Telebirr
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('cbe')}
                  className={`rounded-xl border py-2 text-[11px] font-bold transition ${
                    paymentMethod === 'cbe'
                      ? 'border-blue-500 bg-blue-500/20 text-blue-300'
                      : 'border-white/10 bg-white/5 text-gray-400'
                  }`}
                >
                  CBE Bank
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('cash')}
                  className={`rounded-xl border py-2 text-[11px] font-bold transition ${
                    paymentMethod === 'cash'
                      ? 'border-amber-500 bg-amber-500/20 text-amber-300'
                      : 'border-white/10 bg-white/5 text-gray-400'
                  }`}
                >
                  Cash
                </button>
              </div>
            </div>

            {/* Order Total & Submit */}
            <div className="mt-5 border-t border-white/[0.08] pt-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-gray-400">Total Due:</span>
                <span className="text-sm font-extrabold text-emerald-400">{cartTotal.toLocaleString()} ETB</span>
              </div>
              <button
                type="button"
                onClick={handlePlaceOrder}
                disabled={orderSubmitting}
                className="mt-3 w-full rounded-2xl bg-emerald-500 py-3 text-xs font-bold text-black transition hover:bg-emerald-400 disabled:opacity-50"
              >
                {orderSubmitting ? 'Submitting Order...' : 'Confirm Order & Get Payment Details'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* ORDER SUCCESS SCREEN                                                      */}
      {/* ========================================================================= */}
      {orderSuccess && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4">
          <div className="w-full max-w-sm rounded-3xl border border-emerald-500/30 bg-[#0e121b] p-6 text-center shadow-2xl">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h3 className="text-base font-bold text-white">Order Received!</h3>
            <div className="mt-1 font-mono text-xs font-bold text-emerald-400">
              Order #{orderSuccess.orderNumber}
            </div>
            <p className="mt-2 text-xs text-gray-400">
              Total Amount: <b className="text-white">{orderSuccess.totalPrice.toLocaleString()} ETB</b>
            </p>

            <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.02] p-3 text-left">
              <div className="text-[10px] font-bold text-gray-400 uppercase">Payment Instructions</div>
              <div className="mt-2 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-emerald-400 font-semibold">Telebirr:</span>
                  <span className="font-mono font-bold text-white">{orderSuccess.paymentInstructions?.telebirrPhone}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-blue-400 font-semibold">CBE Account:</span>
                  <span className="font-mono font-bold text-white">{orderSuccess.paymentInstructions?.cbeAccount}</span>
                </div>
              </div>
              <div className="mt-2 text-[10px] text-gray-400">
                Send screenshot in Telegram chat to begin dispatch.
              </div>
            </div>

            <button
              onClick={() => {
                setOrderSuccess(null);
                setShowCheckout(false);
                if (typeof window !== 'undefined' && window.Telegram?.WebApp) {
                  window.Telegram.WebApp.close();
                }
              }}
              className="mt-5 w-full rounded-xl bg-emerald-500 py-3 text-xs font-bold text-black transition hover:bg-emerald-400"
            >
              Back to Telegram Chat
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* PRODUCT DETAIL MODAL                                                      */}
      {/* ========================================================================= */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-sm p-2">
          <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#0c1017] p-5 shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                {selectedItem.category || 'Catalog Item'}
              </span>
              <button
                onClick={() => setSelectedItem(null)}
                className="rounded-full p-1 text-gray-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {selectedItem.images?.[0] && (
              <div className="relative mt-3 aspect-video w-full overflow-hidden rounded-2xl bg-black">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={selectedItem.images[0]}
                  alt={selectedItem.title}
                  className="h-full w-full object-cover"
                />
              </div>
            )}

            <h2 className="mt-3 text-base font-bold text-white">{selectedItem.title}</h2>
            <div className="mt-1 text-sm font-extrabold text-emerald-400">
              {Number(selectedItem.price).toLocaleString()} <span className="text-xs font-normal text-gray-400">ETB</span>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-gray-300">
              {selectedItem.description || 'Verified listing with direct warranty, inspection, and paperwork included.'}
            </p>

            {selectedItem.features?.length > 0 && (
              <div className="mt-3">
                <div className="text-[10px] font-bold text-gray-400 uppercase">Key Specs & Features</div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {selectedItem.features.map((feat, i) => (
                    <span key={i} className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[10px] text-gray-300">
                      {feat}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-5 flex gap-2">
              <button
                onClick={() => {
                  addToCart(selectedItem);
                  setSelectedItem(null);
                  setShowCheckout(true);
                }}
                className="flex-1 rounded-xl bg-emerald-500 py-3 text-xs font-bold text-black transition hover:bg-emerald-400"
              >
                Order Now • {Number(selectedItem.price).toLocaleString()} ETB
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Single source of truth brand footer */}
      <div className="py-6 text-center">
        <p className="text-[10px] text-gray-500 font-medium">
          Powered by <span className="font-bold text-emerald-400">{BRAND.name} ({BRAND.amharicName})</span> • {BRAND.tagline}
        </p>
      </div>
    </div>
  );
}
