import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { parseInitDataOrMock } from '@/lib/twa';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const { searchParams } = new URL(request.url);
    const initData = searchParams.get('initData') || '';

    if (!slug) {
      return NextResponse.json({ error: 'Missing business slug' }, { status: 400 });
    }

    const [biz] = await query<{ id: string; telegram_bot_token: string }>(
      'SELECT id, telegram_bot_token FROM businesses WHERE slug = $1',
      [slug]
    );

    if (!biz) {
      return NextResponse.json({ error: 'Business not found' }, { status: 404 });
    }

    const tgUser = parseInitDataOrMock(initData, biz.telegram_bot_token);
    const emailMatch = tgUser.username ? `${tgUser.username}@telegram.user` : null;

    // Fetch orders
    const orders = await query<{
      id: string;
      order_number: string;
      purchase_price: string;
      status: string;
      payment_status: string;
      ship_address: string;
      notes: string;
      created_at: string;
    }>(
      `SELECT id, order_number, purchase_price, status, payment_status, ship_address, notes, created_at
       FROM item_orders 
       WHERE business_id = $1 ${emailMatch ? 'AND buyer_email = $2' : ''}
       ORDER BY created_at DESC
       LIMIT 10`,
      emailMatch ? [biz.id, emailMatch] : [biz.id]
    );

    // Fetch appointments
    const appointments = await query<{
      id: string;
      service_name: string;
      scheduled_at: string;
      status: string;
      customer_name: string;
      notes: string;
    }>(
      `SELECT id, service_name, scheduled_at, status, customer_name, notes
       FROM appointments 
       WHERE business_id = $1 ${emailMatch ? 'AND customer_email = $2' : ''}
       ORDER BY scheduled_at DESC
       LIMIT 10`,
      emailMatch ? [biz.id, emailMatch] : [biz.id]
    );

    return NextResponse.json({
      success: true,
      orders,
      appointments,
    });
  } catch (error) {
    console.error('Error fetching TWA activity:', error);
    return NextResponse.json({ error: 'Failed to load activity' }, { status: 500 });
  }
}
