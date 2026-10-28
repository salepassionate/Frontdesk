import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { cleanBrand, type Brand } from '@/lib/brand';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    if (!slug) {
      return NextResponse.json({ error: 'Missing business slug' }, { status: 400 });
    }

    // 1. Fetch business profile
    const [biz] = await query<{
      id: string;
      name: string;
      slug: string;
      phone: string;
      email: string;
      address: string;
      city: string;
      logo_url: string;
      currency: string;
      industry_id: string;
      custom_terms: Record<string, string>;
      telegram_bot_username: string;
      brand?: unknown;
    }>(
      `SELECT id, name, slug, phone, email, address, city, logo_url, currency, 
              industry_id, custom_terms, telegram_bot_username, brand
       FROM businesses 
       WHERE slug = $1 AND is_active = true`,
      [slug]
    );

    if (!biz) {
      return NextResponse.json({ error: 'Business not found or inactive' }, { status: 404 });
    }

    // 2. Fetch catalog items
    const catalog = await query<{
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
    }>(
      `SELECT id, title, description, price, price_max, price_type, category, 
              status, images, features, details, deposit_amount, is_featured
       FROM catalog_items 
       WHERE business_id = $1 AND status = 'active'
       ORDER BY is_featured DESC, created_at DESC`,
      [biz.id]
    );

    // 3. Fetch active services (for bookings)
    const services = await query<{
      id: string;
      name: string;
      description: string;
      price: string;
      duration_minutes: number;
    }>(
      `SELECT id, name, description, price, duration_minutes 
       FROM services 
       WHERE business_id = $1 AND is_active = true
       ORDER BY sort_order ASC, created_at ASC`,
      [biz.id]
    );

    // 4. Extract unique categories
    const categories = Array.from(
      new Set(catalog.map(item => item.category).filter(Boolean))
    );

    return NextResponse.json({
      success: true,
      business: {
        id: biz.id,
        name: biz.name,
        slug: biz.slug,
        phone: biz.phone,
        email: biz.email,
        address: biz.address,
        city: biz.city,
        logoUrl: biz.logo_url,
        currency: biz.currency || 'ETB',
        industryId: biz.industry_id,
        customTerms: biz.custom_terms || {},
        telegramBotUsername: biz.telegram_bot_username,
        brand: cleanBrand(biz.brand),
      },
      categories,
      catalog,
      services,
    });
  } catch (error) {
    console.error('Error fetching TWA data:', error);
    return NextResponse.json(
      { error: 'Failed to load business data' },
      { status: 500 }
    );
  }
}
