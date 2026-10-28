import { HttpError, fail, ok, readJson, requireBusiness, requireUser } from '@/lib/api-server';
import { query } from '@/lib/db';
import { generateText, geminiConfigured } from '@/lib/gemini';
import { aiSettings } from '@/lib/ai-settings';

interface SimulatorMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface InlineButton {
  label: string;
  action: string;
  value?: string;
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const business = await requireBusiness(user);
    const body = await readJson(request);
    const message = String(body.message ?? '').trim();
    const history: SimulatorMessage[] = Array.isArray(body.history) ? body.history : [];

    if (!message) {
      throw new HttpError(400, 'Message is required');
    }

    // 1. Fetch business context
    const [profile] = await query<{
      name: string;
      phone: string;
      email: string;
      address: string;
      city: string;
      state: string;
      timezone: string;
      currency: string;
      custom_terms: Record<string, string> | null;
    }>(
      `select name, phone, email, address, city, state, timezone, currency, custom_terms
       from businesses where id = $1`,
      [business.id]
    );

    // 2. Fetch active services
    const services = await query<{
      id: string;
      name: string;
      duration_minutes: number;
      price: number;
      description: string | null;
      images: string[];
    }>(
      `select id, name, duration_minutes, price, description, coalesce(images, '{}') as images
       from services
       where business_id = $1 and is_active = true
       order by name limit 10`,
      [business.id]
    );

    // 3. Fetch business hours
    const hours = await query<{
      day: number;
      is_open: boolean;
      open: string;
      close: string;
    }>(
      `select day_of_week as day, is_open, to_char(open_time, 'HH24:MI') as open, to_char(close_time, 'HH24:MI') as close
       from business_hours where business_id = $1 order by day_of_week`,
      [business.id]
    );

    // 4. Fetch FAQs
    const faqs = await query<{
      question: string;
      answer: string;
      category: string | null;
    }>(
      `select question, answer, category from faqs where business_id = $1 order by created_at limit 10`,
      [business.id]
    );

    // 5. Fetch business knowledge & policies
    const knowledgeItems = await query<{
      title: string;
      category: string;
      content: string;
    }>(
      `select title, category, content
       from business_knowledge
       where business_id = $1 and is_active = true
       order by sort_order, created_at desc limit 10`,
      [business.id]
    );

    // 6. Fetch primary agent
    const [agent] = await query<{
      name: string;
      voice: string;
      personality: string;
      greeting: string;
      system_prompt: string;
      agent_role: string;
      sales_style: string;
      sales_goal: string;
    }>(
      `select name, voice, personality, greeting, system_prompt, agent_role, sales_style, sales_goal
       from agents where business_id = $1 order by created_at limit 1`,
      [business.id]
    );

    const agentName = agent?.name || 'FrontDesk AI';
    const agentRole = agent?.agent_role || 'receptionist';
    const currency = profile?.currency || 'USD';
    const appointmentTerm = profile?.custom_terms?.appointment || 'appointment';
    const appointmentsTerm = profile?.custom_terms?.appointments || 'appointments';

    // Day names helper
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const formattedHours = hours.map(h => 
      `${dayNames[h.day]}: ${h.is_open ? `${h.open} - ${h.close}` : 'Closed'}`
    ).join('\n');

    const formattedServices = services.map(s => 
      `• *${s.name}*: ${currency} ${Number(s.price).toFixed(2)} (${s.duration_minutes} min)${s.description ? ` - ${s.description}` : ''}`
    ).join('\n');

    let reply = '';
    let buttons: InlineButton[] = [];
    let matchedIntent = 'conversation';

    const normalizedMsg = message.toLowerCase();

    // Intent routing
    if (normalizedMsg === '/start' || normalizedMsg === 'hi' || normalizedMsg === 'hello' || normalizedMsg === 'hey') {
      matchedIntent = 'start';
      reply = agent?.greeting
        ? agent.greeting
        : `👋 Welcome to *${profile.name}*!\n\nI am *${agentName}*, your AI ${agentRole}. How can I assist you today?`;

      buttons = [
        { label: '📋 View Services & Pricing', action: 'send_message', value: 'What services do you offer?' },
        { label: `📅 Book ${appointmentTerm}`, action: 'send_message', value: `I want to book a ${appointmentTerm}` },
        { label: '📸 Photos & Work', action: 'send_message', value: 'Can I see photos of your services?' },
        { label: '🕒 Business Hours', action: 'send_message', value: 'What are your hours?' },
        { label: '📍 Location & Contact', action: 'send_message', value: 'Where are you located?' },
      ];
    } else if (normalizedMsg.includes('photo') || normalizedMsg.includes('picture') || normalizedMsg.includes('image') || normalizedMsg.includes('gallery')) {
      matchedIntent = 'photos';
      const matched = services.find(s => normalizedMsg.includes(s.name.toLowerCase())) || services[0];
      if (matched && matched.images && matched.images.length > 0) {
        reply = `📸 *Photo Album: ${matched.name}*\n\n` +
          `Delivering ${matched.images.length} photo(s) of our ${matched.name} facilities and results.\n` +
          `• Price: ${currency} ${Number(matched.price).toFixed(2)}\n` +
          `• Duration: ${matched.duration_minutes} minutes\n\n` +
          `Would you like to schedule an appointment for this?`;
        buttons = [
          { label: `📅 Book ${matched.name}`, action: 'send_message', value: `I want to book ${matched.name}` },
          { label: '📋 View All Services', action: 'send_message', value: 'What services do you offer?' },
        ];
      } else if (matched) {
        reply = `📸 *${matched.name}*\n\n` +
          `${matched.description || 'Professional service at ' + profile.name}\n` +
          `• Price: ${currency} ${Number(matched.price).toFixed(2)}\n` +
          `• Duration: ${matched.duration_minutes} mins\n\n` +
          `Feel free to book a visit or ask our front desk!`;
        buttons = [
          { label: `📅 Book ${matched.name}`, action: 'send_message', value: `I want to book ${matched.name}` },
        ];
      } else {
        reply = `We are preparing our latest photo gallery for *${profile.name}*. Please feel free to ask about any of our services!`;
      }
    } else if (normalizedMsg.includes('service') || normalizedMsg.includes('price') || normalizedMsg.includes('offer') || normalizedMsg === '/services') {
      matchedIntent = 'services';
      if (services.length === 0) {
        reply = `We are currently updating our list of services for *${profile.name}*. Please feel free to ask or contact us at ${profile.phone || 'front desk'}.`;
      } else {
        reply = `✨ *Services & Offerings at ${profile.name}*:\n\n${formattedServices}\n\nWould you like to book any of these ${appointmentsTerm}?`;
        buttons = services.slice(0, 4).map(s => ({
          label: `Book ${s.name}`,
          action: 'send_message',
          value: `I want to book ${s.name}`,
        }));
      }
    } else if (normalizedMsg.includes('hour') || normalizedMsg.includes('open') || normalizedMsg.includes('close') || normalizedMsg === '/hours') {
      matchedIntent = 'hours';
      reply = `🕒 *Business Hours for ${profile.name}*:\n\n${formattedHours || 'Operating hours are not configured yet.'}\n\nCan I help you reserve a time?`;
      buttons = [
        { label: `📅 Book ${appointmentTerm}`, action: 'send_message', value: `I want to book a ${appointmentTerm}` },
        { label: '📋 View Services', action: 'send_message', value: 'What services do you offer?' },
      ];
    } else if (normalizedMsg.includes('where') || normalizedMsg.includes('location') || normalizedMsg.includes('address') || normalizedMsg.includes('contact')) {
      matchedIntent = 'location';
      const addressParts = [profile.address, profile.city, profile.state].filter(Boolean).join(', ');
      reply = `📍 *Contact & Location Information*:\n\n` +
        `• *Business*: ${profile.name}\n` +
        `• *Address*: ${addressParts || 'Visit us in-store'}\n` +
        `• *Phone*: ${profile.phone || 'Available upon booking'}\n` +
        `• *Email*: ${profile.email || 'support'}\n\n` +
        `Feel free to let me know if you would like directions or want to schedule a visit!`;
      buttons = [
        { label: `📅 Book ${appointmentTerm}`, action: 'send_message', value: `Book a ${appointmentTerm}` },
      ];
    } else if (normalizedMsg.includes('book') || normalizedMsg.includes('schedule') || normalizedMsg.includes('reserve') || normalizedMsg.includes('appointment')) {
      matchedIntent = 'booking';
      const matchedService = services.find(s => normalizedMsg.includes(s.name.toLowerCase()));
      if (matchedService) {
        reply = `🗓️ *Booking: ${matchedService.name}*\n` +
          `• Price: ${currency} ${Number(matchedService.price).toFixed(2)}\n` +
          `• Duration: ${matchedService.duration_minutes} minutes\n\n` +
          `Please pick a preferred time slot or reply with your preferred date and time:`;
        buttons = [
          { label: 'Tomorrow at 10:00 AM', action: 'send_message', value: `Book ${matchedService.name} tomorrow at 10:00 AM` },
          { label: 'Tomorrow at 2:00 PM', action: 'send_message', value: `Book ${matchedService.name} tomorrow at 2:00 PM` },
          { label: 'Tomorrow at 4:30 PM', action: 'send_message', value: `Book ${matchedService.name} tomorrow at 4:30 PM` },
        ];
      } else {
        reply = `🗓️ *Schedule an ${appointmentTerm}*\n\n` +
          `Which service would you like to schedule? Here are our top options:\n\n${formattedServices}`;
        buttons = services.slice(0, 4).map(s => ({
          label: s.name,
          action: 'send_message',
          value: `I want to book ${s.name}`,
        }));
      }
    } else {
      // 6. Check matching FAQs first
      const faqMatch = faqs.find(f => 
        normalizedMsg.includes(f.question.toLowerCase().replace(/[^a-z0-9 ]/g, '')) ||
        f.question.toLowerCase().split(' ').some(w => w.length > 4 && normalizedMsg.includes(w))
      );

      if (faqMatch) {
        matchedIntent = 'faq';
        reply = `💡 *${faqMatch.question}*\n\n${faqMatch.answer}`;
      } else {
        // Check matching knowledge documents
        const knowledgeMatch = knowledgeItems.find(k => 
          normalizedMsg.includes(k.title.toLowerCase()) ||
          k.title.toLowerCase().split(' ').some(w => w.length > 4 && normalizedMsg.includes(w))
        );

        if (knowledgeMatch) {
          matchedIntent = 'knowledge';
          reply = `📖 *${knowledgeMatch.title}*\n\n${knowledgeMatch.content}`;
        } else {
        // 7. Conversational response via Gemini if configured
        const settings = await aiSettings(business.id);
        const hasGemini = geminiConfigured() || Boolean(settings.apiKey);

        if (hasGemini) {
          try {
            const systemPrompt = `You are ${agentName}, a polite, professional, and knowledgeable AI ${agentRole} for "${profile.name}".
Your personality: ${agent?.personality || 'warm, efficient, and welcoming'}.
Sales style: ${agent?.sales_style || 'helpful and consultative'}.
Sales goal: ${agent?.sales_goal || 'assist customers, inform them about services, and guide them to book an appointment'}.

Business details:
- Name: ${profile.name}
- Phone: ${profile.phone || 'N/A'}
- Address: ${[profile.address, profile.city, profile.state].filter(Boolean).join(', ') || 'N/A'}
- Timezone: ${profile.timezone}
- Currency: ${currency}

Services:
${formattedServices}

Hours:
${formattedHours}

FAQs:
${faqs.map(f => `Q: ${f.question}\nA: ${f.answer}`).join('\n\n')}

Knowledge & Policies:
${knowledgeItems.map(k => `• ${k.title} (${k.category}): ${k.content}`).join('\n\n') || 'Standard procedures apply.'}

Agent Instructions:
${agent?.system_prompt || 'Respond concisely and helpfully as a Telegram chatbot. Use friendly emojis and Telegram-style bold formatting (*word*). Always invite the customer to book or ask further questions.'}
Keep answers concise (under 120 words) suitable for Telegram mobile chat.`;

            const historyContext = history.slice(-4).map(h => `${h.role === 'user' ? 'Customer' : agentName}: ${h.content}`).join('\n');
            const prompt = `${historyContext ? `Recent conversation:\n${historyContext}\n\n` : ''}Customer: ${message}\n${agentName}:`;

            const geminiRes = await generateText({
              prompt,
              system: systemPrompt,
              temperature: 0.4,
              maxOutputTokens: 250,
              apiKey: settings.apiKey,
              models: settings.models,
            });

            reply = geminiRes.text;
            matchedIntent = 'llm_generated';
          } catch {
            reply = `Thank you for reaching out to *${profile.name}*!\n\nI would be happy to help you with our services, scheduling an ${appointmentTerm}, or answering any questions about our offerings.`;
          }
        } else {
          reply = `Thank you for reaching out to *${profile.name}*!\n\nI can help you view our services, check operating hours, or book a ${appointmentTerm}. How can I best assist you?`;
          buttons = [
            { label: '📋 View Services', action: 'send_message', value: 'What services do you offer?' },
            { label: `📅 Book ${appointmentTerm}`, action: 'send_message', value: `I want to book a ${appointmentTerm}` },
            { label: '🕒 Hours', action: 'send_message', value: 'What are your hours?' },
          ];
        }
      }
    }
  }

    return ok({
      reply,
      buttons,
      matchedIntent,
      agentName,
      agentRole,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });
  } catch (error) {
    return fail(error);
  }
}
