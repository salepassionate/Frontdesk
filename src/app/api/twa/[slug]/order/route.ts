import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { parseInitDataOrMock } from '@/lib/twa';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const body = await request.json().catch(() => ({}));
    const {
      items = [],
      deliveryType = 'delivery',
      deliveryAddress = '',
      city = 'Addis Ababa',
      phone = '',
      customerName = '',
      notes = '',
      paymentMethod = 'telebirr',
      initData = '',
    } = body;

    if (!slug) {
      return NextResponse.json({ error: 'Missing business slug' }, { status: 400 });
    }

    if (!items || items.length === 0) {
      return NextResponse.json({ error: 'Cart is empty' }, { status: 400 });
    }

    // 1. Get business
    const [biz] = await query<{
      id: string;
      name: string;
      phone: string;
      telegram_bot_token: string;
      telegram_bot_username: string;
    }>(
      'SELECT id, name, phone, telegram_bot_token, telegram_bot_username FROM businesses WHERE slug = $1',
      [slug]
    );

    if (!biz) {
      return NextResponse.json({ error: 'Business not found' }, { status: 404 });
    }

    // 2. Identify Telegram user
    const tgUser = parseInitDataOrMock(initData, biz.telegram_bot_token);
    const finalName = customerName || `${tgUser.first_name} ${tgUser.last_name || ''}`.trim() || 'Telegram Buyer';
    const finalPhone = phone || '';
    const finalEmail = tgUser.username ? `${tgUser.username}@telegram.user` : 'buyer@frontdesk.et';

    // 3. Compute total price
    const primaryItem = items[0];
    const totalPrice = items.reduce((sum: number, item: { price: number | string; quantity?: number }) => {
      const q = item.quantity || 1;
      return sum + Number(item.price || 0) * q;
    }, 0);

    const itemsSummary = items
      .map((it: { title: string; quantity?: number; price: number | string }) => `${it.title} (x${it.quantity || 1}) - ${it.price} ETB`)
      .join(', ');

    // 4. Insert into item_orders
    const [order] = await query<{ id: string; order_number: string }>(
      `INSERT INTO item_orders (
        item_id, business_id, buyer_name, buyer_email, buyer_phone,
        purchase_price, payment_status, status, ship_address, ship_city,
        notes
      ) VALUES ($1, $2, $3, $4, $5, $6, 'pending', 'pending', $7, $8, $9)
      RETURNING id, order_number`,
      [
        primaryItem?.itemId || null,
        biz.id,
        finalName,
        finalEmail,
        finalPhone,
        totalPrice,
        deliveryType === 'delivery' ? deliveryAddress || 'Standard Delivery' : 'Store Pickup',
        city,
        `[TWA Order] Items: ${itemsSummary}. Method: ${paymentMethod.toUpperCase()}. Notes: ${notes}`,
      ]
    );

    // 5. Notify business dashboard
    await query(
      `INSERT INTO notifications (business_id, type, title, description, link)
       VALUES ($1, 'order', $2, $3, $4)`,
      [
        biz.id,
        `New Telegram Order #${order.order_number}`,
        `${finalName} placed an order for ${totalPrice.toLocaleString()} ETB (${items.length} item(s)). Payment: ${paymentMethod.toUpperCase()}.`,
        `/dashboard/orders`,
      ]
    ).catch(() => undefined);

    // 6. Payment instructions
    const paymentInstructions = {
      method: paymentMethod,
      telebirrPhone: biz.phone || '0911000000',
      cbeAccount: '1000289192841',
      accountName: biz.name,
      totalAmount: totalPrice,
    };

    return NextResponse.json({
      success: true,
      orderId: order.id,
      orderNumber: order.order_number,
      totalPrice,
      paymentInstructions,
      message: `Order #${order.order_number} confirmed! Total: ${totalPrice.toLocaleString()} ETB.`,
    });
  } catch (error) {
    console.error('Error creating TWA order:', error);
    return NextResponse.json(
      { error: 'Failed to place order' },
      { status: 500 }
    );
  }
}
