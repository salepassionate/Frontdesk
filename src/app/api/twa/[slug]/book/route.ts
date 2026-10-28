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
      serviceId,
      serviceName,
      scheduledAt,
      durationMinutes = 30,
      customerName,
      customerPhone,
      customerEmail,
      notes = '',
      initData = '',
    } = body;

    if (!slug) {
      return NextResponse.json({ error: 'Missing business slug' }, { status: 400 });
    }

    if (!scheduledAt || !customerName) {
      return NextResponse.json(
        { error: 'Please provide scheduled date/time and customer name' },
        { status: 400 }
      );
    }

    // 1. Get business
    const [biz] = await query<{
      id: string;
      name: string;
      telegram_bot_token: string;
      telegram_bot_username: string;
    }>(
      'SELECT id, name, telegram_bot_token, telegram_bot_username FROM businesses WHERE slug = $1',
      [slug]
    );

    if (!biz) {
      return NextResponse.json({ error: 'Business not found' }, { status: 404 });
    }

    // 2. Identify Telegram user if initData is provided
    const tgUser = parseInitDataOrMock(initData, biz.telegram_bot_token);
    const finalName = customerName || `${tgUser.first_name} ${tgUser.last_name || ''}`.trim() || 'Telegram Client';
    const finalPhone = customerPhone || '';
    const finalEmail = customerEmail || (tgUser.username ? `${tgUser.username}@telegram.user` : 'client@frontdesk.et');

    const startDate = new Date(scheduledAt);
    const endDate = new Date(startDate.getTime() + durationMinutes * 60 * 1000);

    // 3. Insert appointment
    const [appointment] = await query<{ id: string }>(
      `INSERT INTO appointments (
        business_id, service_id, service_name, customer_name, customer_phone, customer_email,
        scheduled_at, ends_at, duration_minutes, status, source, notes
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'confirmed', 'telegram', $10)
      RETURNING id`,
      [
        biz.id,
        serviceId || null,
        serviceName || 'General Consultation / Visit',
        finalName,
        finalPhone,
        finalEmail,
        startDate.toISOString(),
        endDate.toISOString(),
        durationMinutes,
        notes ? `[TWA Booked] ${notes}` : '[TWA Booked via Telegram Mini App]',
      ]
    );

    // 4. Also record notification in business dashboard
    await query(
      `INSERT INTO notifications (business_id, type, title, description, link)
       VALUES ($1, 'appointment', $2, $3, $4)`,
      [
        biz.id,
        `New Appointment: ${finalName}`,
        `${serviceName || 'Session'} scheduled for ${startDate.toLocaleDateString()} at ${startDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} via Telegram Mini App.`,
        `/dashboard/appointments`,
      ]
    ).catch(() => undefined);

    return NextResponse.json({
      success: true,
      appointmentId: appointment.id,
      message: `Appointment confirmed for ${startDate.toLocaleDateString()} at ${startDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
      details: {
        id: appointment.id,
        serviceName: serviceName || 'General Consultation / Visit',
        scheduledAt: startDate.toISOString(),
        customerName: finalName,
      },
    });
  } catch (error) {
    console.error('Error creating TWA appointment:', error);
    return NextResponse.json(
      { error: 'Failed to book appointment' },
      { status: 500 }
    );
  }
}
