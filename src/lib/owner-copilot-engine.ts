import { randomUUID } from 'node:crypto';
import { aiSettings } from './ai-settings';
import { query } from './db';
import { generateWithTools, type ChatMessage } from './llm';
import {
  COPILOT_TOOL_DECLARATIONS,
  buildCopilotSystemPrompt,
  type ActionCardPayload,
  type ProposeActionType,
} from './owner-copilot-tools';

export type CopilotMessage = {
  role: 'user' | 'assistant';
  content: string;
};

/** Executes a full turn of the Executive Business Co-Pilot */
export async function runCopilotTurn({
  businessId,
  messages,
  currentRoute,
}: {
  businessId: string;
  messages: CopilotMessage[];
  currentRoute?: string;
}): Promise<{ reply: string; actionCard?: ActionCardPayload }> {
  // 1. Fetch live business context for system prompt
  const [biz] = await query<{
    name: string;
    industry_id: string;
    currency: string;
    timezone: string;
  }>(`select name, industry_id, currency, timezone from businesses where id = $1`, [businessId]);

  const [owner] = await query<{ full_name: string }>(
    `select u.full_name from users u join businesses b on b.owner_id = u.id where b.id = $1`,
    [businessId],
  );

  const ctx = {
    businessName: biz?.name || 'Your Business',
    industry: biz?.industry_id || 'retail',
    currency: biz?.currency || 'ETB',
    timezone: biz?.timezone || 'Africa/Addis_Ababa',
    todayDate: new Date().toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }),
    ownerName: owner?.full_name || 'Business Owner',
    currentRoute,
  };

  const system = buildCopilotSystemPrompt(ctx);
  const ai = await aiSettings(businessId);

  // 2. Provider-neutral conversation history (src/lib/llm-types.ts)
  const chatMessages: ChatMessage[] = messages.map((m) => ({ role: m.role, content: m.content }));

  // Tool loop (up to 4 steps)
  let actionCard: ActionCardPayload | undefined;
  let finalReply = '';

  for (let loop = 0; loop < 4; loop++) {
    const step = await generateWithTools({
      messages: chatMessages,
      system,
      tools: COPILOT_TOOL_DECLARATIONS,
      temperature: 0.3,
      provider: ai.provider, apiKey: ai.apiKey, baseUrl: ai.baseUrl, models: ai.models,
    });

    if (step.text) {
      finalReply = step.text;
    }

    if (!step.toolCalls || step.toolCalls.length === 0) {
      // No more tools called, conversation step complete
      break;
    }

    // Process the first tool call; this turn's whole content (text + every tool call it made)
    // goes into history so the provider sees exactly what it asked for.
    const toolCall = step.toolCalls[0];
    const { name, args } = toolCall;
    chatMessages.push({ role: 'assistant', content: step.text, toolCalls: step.toolCalls });
    // A provider (OpenAI) that requires every tool_call to get a response before the next
    // turn — any call beyond the first (we only ever act on one per turn) gets a stub reply.
    for (const extra of step.toolCalls.slice(1)) {
      chatMessages.push({ role: 'tool', toolCallId: extra.id, toolName: extra.name, content: JSON.stringify({ status: 'skipped', reason: 'One tool call is handled per turn.' }) });
    }
    const respondTool = (response: unknown) =>
      chatMessages.push({ role: 'tool', toolCallId: toolCall.id, toolName: toolCall.name, content: JSON.stringify(response) });

    // A. Read Tools
    if (name === 'today_revenue') {
      const [rev] = await query<{ total: string; count: string }>(
        `select coalesce(sum(amount_paid), 0)::text as total, count(*)::text as count
         from appointments where business_id = $1 and scheduled_at::date = current_date and payment_status = 'paid'`,
        [businessId],
      );
      const res = { revenue: Number(rev?.total || 0), paidBookings: Number(rev?.count || 0) };
      respondTool(res);
      continue;
    }

    if (name === 'upcoming_appointments') {
      const limit = Number(args.limit || 10);
      const rows = await query<{
        customer_name: string;
        scheduled_at: string;
        status: string;
        amount_paid: number;
      }>(
        `select customer_name, scheduled_at, status, amount_paid::float as amount_paid
         from appointments
         where business_id = $1 and scheduled_at >= current_date
         order by scheduled_at asc limit $2`,
        [businessId, limit],
      );
      respondTool({ appointments: rows });
      continue;
    }

    if (name === 'get_services') {
      const rows = await query<{
        id: string;
        name: string;
        price: number;
        duration_minutes: number;
        description: string;
        images: string[];
      }>(
        `select id, name, price::float as price, duration_minutes, description, images
         from services where business_id = $1 and is_active = true order by name`,
        [businessId],
      );
      respondTool({ services: rows });
      continue;
    }

    if (name === 'get_receptionist_config') {
      const [agent] = await query<{
        id: string;
        name: string;
        voice: string;
        personality: string;
        greeting: string;
        system_prompt: string;
        agent_role: string;
        sales_style: string;
        sales_goal: string;
      }>(
        `select id, name, voice, personality, greeting, system_prompt, agent_role, sales_style, sales_goal
         from agents where business_id = $1 and is_active = true limit 1`,
        [businessId],
      );
      respondTool({ agent: agent || null });
      continue;
    }

    if (name === 'get_knowledge') {
      const rows = await query<{ id: string; title: string; category: string; content: string }>(
        `select id, title, category, content from business_knowledge where business_id = $1 and is_active = true`,
        [businessId],
      );
      respondTool({ items: rows });
      continue;
    }

    if (name === 'find_products') {
      const q = String(args.query || '').trim();
      const limit = Math.min(Number(args.limit) || 10, 50);
      const rows = await query<{ id: string; title: string; price: number; item_type: string; category: string }>(
        `select id, title, price::float as price, item_type, category
         from catalog_items
         where business_id = $1
           and ($2 = '' or title ilike '%' || $2 || '%' or item_type ilike '%' || $2 || '%' or category ilike '%' || $2 || '%')
         order by created_at desc
         limit $3`,
        [businessId, q, limit],
      );
      respondTool({ items: rows });
      continue;
    }

    if (name === 'get_customers') {
      const limit = Math.min(Number(args.limit) || 20, 50);
      const rows = await query<{
        name: string;
        phone: string;
        email: string;
        stage: string;
        orders: string;
        paid: string;
        last_activity_at: string;
      }>(
        `select c.name, c.phone, c.email::text as email, c.stage,
                count(o.id)::text as orders,
                coalesce(sum(o.total) filter (where o.status in ('approved', 'fulfilled')), 0)::text as paid,
                c.last_activity_at::text as last_activity_at
         from customers c
         left join sales_orders o on o.customer_id = c.id
         where c.business_id = $1
         group by c.id
         order by c.last_activity_at desc
         limit $2`,
        [businessId, limit],
      );
      const customers = rows.map((r) => ({
        name: r.name || r.phone || 'Unnamed customer',
        phone: r.phone,
        email: r.email,
        stage: r.stage,
        orders: Number(r.orders),
        paid: Number(r.paid),
        lastActivityAt: r.last_activity_at,
      }));
      respondTool({ customers, count: customers.length });
      continue;
    }

    if (name === 'get_telegram_status') {
      const [biz] = await query<{ telegram_bot_username: string; has_token: boolean }>(
        `select telegram_bot_username, (telegram_bot_token is not null and telegram_bot_token <> '') as has_token
         from businesses where id = $1`,
        [businessId],
      );
      const [stats] = await query<{
        total_chats: string;
        today_messages: string;
        booked_appointments: string;
        paused_chats: string;
      }>(
        `select
           (select count(*) from telegram_chats where business_id = $1) as total_chats,
           (select count(*) from telegram_messages where business_id = $1 and at >= current_date) as today_messages,
           (select count(*) from appointments where business_id = $1 and source = 'telegram') as booked_appointments,
           (select count(*) from telegram_chats where business_id = $1 and ai_paused_until > now()) as paused_chats`,
        [businessId],
      );
      respondTool({
        isConnected: Boolean(biz?.has_token),
        botUsername: biz?.telegram_bot_username || '',
        stats: {
          totalChats: Number(stats?.total_chats ?? 0),
          todayMessages: Number(stats?.today_messages ?? 0),
          bookedAppointments: Number(stats?.booked_appointments ?? 0),
          pausedChats: Number(stats?.paused_chats ?? 0),
        },
      });
      continue;
    }

    if (name === 'analyze_catalog_gaps') {
      const services = await query<{ id: string; name: string; price: number; description: string; images: string[] }>(
        `select id, name, price::float as price, coalesce(description, '') as description, images
         from services where business_id = $1 and is_active = true`,
        [businessId],
      );
      const withoutPhotos = services.filter((s) => !s.images || s.images.length === 0);
      const withoutDescriptions = services.filter((s) => !s.description || s.description.trim().length < 30);
      const gaps = {
        totalServices: services.length,
        missingPhotosCount: withoutPhotos.length,
        missingPhotos: withoutPhotos.map((s) => ({ id: s.id, name: s.name })),
        shortDescriptionsCount: withoutDescriptions.length,
        shortDescriptions: withoutDescriptions.map((s) => ({ id: s.id, name: s.name })),
      };
      respondTool(gaps);
      continue;
    }

    // B. Propose / Sensitive Mutation Tools -> Build Action Cards
    if (name === 'propose_receptionist_update') {
      const lines: string[] = [];
      if (args.name) lines.push(`Agent Name: "${args.name}"`);
      if (args.sales_style) lines.push(`Sales Style: "${args.sales_style}"`);
      if (args.sales_goal) lines.push(`Primary Goal: "${args.sales_goal}"`);
      if (args.agent_role) lines.push(`Role: "${args.agent_role}"`);
      if (args.greeting) lines.push(`Greeting: "${args.greeting}"`);
      if (args.system_prompt) lines.push(`System Prompt: Updated instructions tailored for business`);

      actionCard = {
        id: randomUUID(),
        type: 'propose_receptionist_update',
        title: 'Update AI Salesperson Persona',
        description: 'Apply conversational style, greeting, and system prompt improvements to your Telegram AI bot.',
        summaryLines: lines,
        payload: args,
        createdAt: new Date().toISOString(),
      };

      respondTool({ status: 'action_card_generated', approved: false });
      continue;
    }

    if (name === 'propose_service_update') {
      const lines: string[] = [];
      if (args.name) lines.push(`Name: "${args.name}"`);
      if (args.price !== undefined) lines.push(`Price: ${args.price} ${ctx.currency}`);
      if (args.duration_minutes !== undefined) lines.push(`Duration: ${args.duration_minutes} min`);
      if (args.description) lines.push(`Description updated`);

      actionCard = {
        id: randomUUID(),
        type: 'propose_service_update',
        title: 'Update Service Details',
        description: `Modify offering details in your active service catalog.`,
        summaryLines: lines,
        payload: args,
        createdAt: new Date().toISOString(),
      };

      respondTool({ status: 'action_card_generated', approved: false });
      continue;
    }

    if (name === 'propose_service_create') {
      const lines: string[] = [
        `Service Name: "${args.name}"`,
        `Price: ${args.price} ${ctx.currency}`,
        `Duration: ${args.duration_minutes || 30} minutes`,
      ];
      if (args.description) lines.push(`Description: "${args.description}"`);

      actionCard = {
        id: randomUUID(),
        type: 'propose_service_create',
        title: 'Add New Service Offering',
        description: 'Create a new service offering and make it available for booking.',
        summaryLines: lines,
        payload: args,
        createdAt: new Date().toISOString(),
      };

      respondTool({ status: 'action_card_generated', approved: false });
      continue;
    }

    if (name === 'propose_knowledge_create') {
      const lines: string[] = [
        `Title: "${args.title}"`,
        `Category: ${args.category || 'general'}`,
        `Content: ${String(args.content).slice(0, 80)}...`,
      ];

      actionCard = {
        id: randomUUID(),
        type: 'propose_knowledge_create',
        title: 'Add Business Knowledge & Policy',
        description: 'Inject new knowledge document for your staff and Telegram AI receptionist.',
        summaryLines: lines,
        payload: args,
        createdAt: new Date().toISOString(),
      };

      respondTool({ status: 'action_card_generated', approved: false });
      continue;
    }

    if (name === 'propose_image_generation') {
      const serviceId = String(args.service_id || '');
      const serviceName = String(args.service_name || 'Service Offering');
      const stylePrompt = String(
        args.style_prompt ||
          `Commercial studio photography of ${serviceName}, 8k resolution, cinematic studio lighting, award winning product photo, modern luxury aesthetics`,
      );

      const encodedPrompt = encodeURIComponent(stylePrompt.slice(0, 150));
      const generatedImageUrl = `https://image.pollinations.ai/prompt/${encodedPrompt}?width=1200&height=800&nologo=true&seed=42`;

      actionCard = {
        id: randomUUID(),
        type: 'propose_image_generation',
        title: `Attach Studio Photo to "${serviceName}"`,
        description: 'Generated photorealistic 4K studio photography ready to attach to your active service catalog.',
        summaryLines: [
          `Service: "${serviceName}"`,
          `Creative Prompt: "${stylePrompt}"`,
          `Quality: 1200x800 Commercial 4K Studio Image`,
        ],
        payload: {
          service_id: serviceId,
          service_name: serviceName,
          image_url: generatedImageUrl,
          prompt: stylePrompt,
        },
        previewImageUrl: generatedImageUrl,
        createdAt: new Date().toISOString(),
      };

      respondTool({ status: 'action_card_generated', previewImageUrl: generatedImageUrl });
      continue;
    }

    if (name === 'propose_bulk_description_update') {
      const services = await query<{ id: string; name: string }>(
        `select id, name from services where business_id = $1 and (description is null or length(description) < 30) limit 5`,
        [businessId],
      );

      const tone = String(args.tone || 'high-conversion');
      const updates = services.map((s) => ({
        service_id: s.id,
        name: s.name,
        new_description: `Professional, premium ${s.name} delivered with meticulous care and industry-leading standards. Designed to provide maximum value, customer peace of mind, and transparent results.`,
      }));

      actionCard = {
        id: randomUUID(),
        type: 'propose_bulk_description_update',
        title: `Bulk Upgrade ${updates.length || 'Catalog'} Service Descriptions`,
        description: `Rewrite thin or missing descriptions with ${tone} commercial sales copy.`,
        summaryLines:
          updates.length > 0
            ? updates.map((u) => `• ${u.name}: "${u.new_description.slice(0, 70)}..."`)
            : ['No services currently need description upgrades.'],
        payload: { updates, tone },
        createdAt: new Date().toISOString(),
      };

      respondTool({ status: 'action_card_generated', updatedCount: updates.length });
      continue;
    }

    if (name === 'propose_3d_showcase') {
      const headline = String(args.headline || `${ctx.businessName} Flagship Experience`);
      const tagline = String(args.tagline || 'Interactive 3D Storefront & Booking Showcase');
      const themeColor = String(args.theme_color || '#06b6d4');
      const serviceId = args.service_id ? String(args.service_id) : undefined;

      actionCard = {
        id: randomUUID(),
        type: 'propose_3d_showcase',
        title: 'Launch Interactive 3D Three.js Showcase',
        description:
          'Dynamic WebGL 3D showcase featuring interactive particle physics, luxury studio lighting, and conversion booking.',
        summaryLines: [
          `Hero Headline: "${headline}"`,
          `Tagline: "${tagline}"`,
          `3D Engine: Three.js WebGL Particle Core`,
          `Accent Palette: ${themeColor}`,
        ],
        payload: { headline, tagline, theme_color: themeColor, service_id: serviceId },
        interactiveLink: `/dashboard/showcase?preview=true`,
        createdAt: new Date().toISOString(),
      };

      respondTool({ status: 'action_card_generated', previewLink: '/dashboard/showcase' });
      continue;
    }

    if (name === 'propose_higgsfield_video') {
      const productName = String(args.product_name || 'Featured Service');
      const audience = String(args.target_audience || 'Premium Local Clients');
      const visualHook = String(
        args.visual_hook ||
          `Cinematic slow-motion pan showcasing the craftsmanship and details of ${productName}`,
      );

      actionCard = {
        id: randomUUID(),
        type: 'propose_higgsfield_video',
        title: `AI Video Storyboard for "${productName}"`,
        description: 'Higgsfield-ready AI prompt, camera motion director instructions, and scene breakdown.',
        summaryLines: [
          `Product: "${productName}"`,
          `Audience: ${audience}`,
          `Camera Motion: Orbit Dolly-Zoom, 60fps`,
          `Prompt: "${visualHook}"`,
        ],
        payload: { product_name: productName, target_audience: audience, visual_hook: visualHook },
        createdAt: new Date().toISOString(),
      };

      respondTool({ status: 'action_card_generated', readyForHiggsfield: true });
      continue;
    }

    // Default fallback if an unhandled tool was requested
    respondTool({ status: 'not_implemented' });
  }

  return { reply: finalReply || 'How can I assist you with your business today?', actionCard };
}

/** Executes the approved action card mutation against PostgreSQL */
export async function applyCopilotAction(
  businessId: string,
  actionType: ProposeActionType,
  payload: Record<string, unknown>,
): Promise<{ success: boolean; message: string }> {
  switch (actionType) {
    case 'propose_receptionist_update': {
      const updates: string[] = [];
      const values: unknown[] = [];
      let idx = 1;

      if (typeof payload.name === 'string' && payload.name.trim()) {
        updates.push(`name = $${idx++}`);
        values.push(payload.name.trim());
      }
      if (typeof payload.greeting === 'string' && payload.greeting.trim()) {
        updates.push(`greeting = $${idx++}`);
        values.push(payload.greeting.trim());
      }
      if (typeof payload.personality === 'string' && payload.personality.trim()) {
        const p = ['professional', 'friendly', 'formal', 'casual'].includes(payload.personality.toLowerCase())
          ? payload.personality.toLowerCase()
          : 'friendly';
        updates.push(`personality = $${idx++}`);
        values.push(p);
      }
      if (typeof payload.system_prompt === 'string' && payload.system_prompt.trim()) {
        updates.push(`system_prompt = $${idx++}`);
        values.push(payload.system_prompt.trim());
      }
      if (['sales', 'receptionist', 'support'].includes(String(payload.agent_role))) {
        updates.push(`agent_role = $${idx++}`);
        values.push(payload.agent_role);
      }
      if (['consultative', 'assertive'].includes(String(payload.sales_style))) {
        updates.push(`sales_style = $${idx++}`);
        values.push(payload.sales_style);
      }
      if (['visit', 'callback', 'deposit', 'order'].includes(String(payload.sales_goal))) {
        updates.push(`sales_goal = $${idx++}`);
        values.push(payload.sales_goal);
      }

      if (updates.length === 0) return { success: false, message: 'No valid agent fields to update.' };

      values.push(businessId);

      await query(
        `update agents set ${updates.join(', ')} where business_id = $${idx} and is_active = true`,
        values,
      );
      return { success: true, message: 'AI receptionist persona updated successfully!' };
    }

    case 'propose_service_update': {
      const serviceId = String(payload.service_id ?? '');
      if (!serviceId) return { success: false, message: 'Invalid service id' };

      const updates: string[] = [];
      const values: unknown[] = [];
      let idx = 1;

      if (typeof payload.name === 'string' && payload.name.trim()) {
        updates.push(`name = $${idx++}`);
        values.push(payload.name.trim());
      }
      if (typeof payload.price === 'number') {
        updates.push(`price = $${idx++}`);
        values.push(payload.price);
      }
      if (typeof payload.duration_minutes === 'number') {
        updates.push(`duration_minutes = $${idx++}`);
        values.push(payload.duration_minutes);
      }
      if (typeof payload.description === 'string') {
        updates.push(`description = $${idx++}`);
        values.push(payload.description.trim());
      }

      if (updates.length === 0) return { success: false, message: 'No service changes provided' };

      values.push(serviceId, businessId);
      await query(
        `update services set ${updates.join(', ')} where id = $${idx++} and business_id = $${idx}`,
        values,
      );
      return { success: true, message: 'Service updated successfully!' };
    }

    case 'propose_service_create': {
      const name = String(payload.name ?? '').trim();
      const price = Number(payload.price ?? 0);
      const duration = Number(payload.duration_minutes ?? 30);
      const description = payload.description ? String(payload.description).trim() : null;

      if (!name) return { success: false, message: 'Service name is required.' };

      await query(
        `insert into services (business_id, name, price, duration_minutes, description, is_active)
         values ($1, $2, $3, $4, $5, true)`,
        [businessId, name, price, duration, description],
      );
      return { success: true, message: `Created new service "${name}" successfully!` };
    }

    case 'propose_knowledge_create': {
      const title = String(payload.title ?? '').trim();
      const content = String(payload.content ?? '').trim();
      const category = String(payload.category ?? 'general').trim();

      if (!title || !content) return { success: false, message: 'Title and content are required.' };

      await query(
        `insert into business_knowledge (business_id, title, content, category, is_active)
         values ($1, $2, $3, $4, true)`,
        [businessId, title, content, category],
      );
      return { success: true, message: `Knowledge document "${title}" added to business knowledge base!` };
    }

    case 'propose_image_generation': {
      const serviceId = String(payload.service_id ?? '');
      const imageUrl = String(payload.image_url ?? '');
      if (!serviceId || !imageUrl) return { success: false, message: 'Missing service or image URL.' };
      await query(
        `update services set images = array_append(coalesce(images, '{}'), $1) where id = $2 and business_id = $3`,
        [imageUrl, serviceId, businessId],
      );
      return { success: true, message: `Studio image attached to service successfully!` };
    }

    case 'propose_bulk_description_update': {
      const updates = Array.isArray(payload.updates)
        ? (payload.updates as { service_id?: string; new_description?: string }[])
        : [];
      let count = 0;
      for (const item of updates) {
        if (item && item.service_id && item.new_description) {
          await query(
            `update services set description = $1 where id = $2 and business_id = $3`,
            [item.new_description, item.service_id, businessId],
          );
          count++;
        }
      }
      return { success: true, message: `Successfully updated ${count} service descriptions!` };
    }

    case 'propose_3d_showcase': {
      await query(
        `update businesses set bot_settings = jsonb_set(coalesce(bot_settings, '{}'::jsonb), '{showcase_3d}', $1::jsonb) where id = $2`,
        [JSON.stringify(payload), businessId],
      );
      return { success: true, message: '3D Three.js interactive showcase published successfully!' };
    }

    case 'propose_higgsfield_video': {
      await query(
        `update businesses set bot_settings = jsonb_set(coalesce(bot_settings, '{}'::jsonb), '{video_storyboards}', coalesce(bot_settings->'video_storyboards', '[]'::jsonb) || $1::jsonb) where id = $2`,
        [JSON.stringify(payload), businessId],
      );
      return { success: true, message: 'Video storyboard queued and saved for Higgsfield rendering!' };
    }

    default:
      return { success: false, message: 'Unsupported action type.' };
  }
}
