// Pure logic of the Business Executive Co-Pilot: tool declarations, argument validation,
// and diff descriptions for action cards. No database imports so it runs anywhere and in tests.

export type FunctionDeclaration = {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
};

/** All tools available to the Business Co-Pilot */
export const COPILOT_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  // Read Tools
  {
    name: 'today_revenue',
    description: 'Get revenue and orders paid today.',
    parameters: { type: 'OBJECT', properties: {}, required: [] },
  },
  {
    name: 'upcoming_appointments',
    description: 'Get upcoming customer appointments, bookings or visits for today and this week.',
    parameters: {
      type: 'OBJECT',
      properties: {
        limit: { type: 'INTEGER', description: 'Max number of appointments to return (default 10)' },
      },
      required: [],
    },
  },
  {
    name: 'get_services',
    description: 'List the business services, prices, durations, and whether they have photos.',
    parameters: { type: 'OBJECT', properties: {}, required: [] },
  },
  {
    name: 'get_receptionist_config',
    description: 'Get the active AI receptionist persona, name, voice, greeting, sales style, sales goal, and prompt.',
    parameters: { type: 'OBJECT', properties: {}, required: [] },
  },
  {
    name: 'get_knowledge',
    description: 'List the business policies, warranty terms, and staff information stored in the knowledge base.',
    parameters: { type: 'OBJECT', properties: {}, required: [] },
  },
  {
    name: 'find_products',
    description:
      'List catalog products or inventory items. Pass a name/category to search, or leave query empty to list the catalog.',
    parameters: {
      type: 'OBJECT',
      properties: {
        query: { type: 'STRING', description: 'Name or category to search for; leave empty to list items' },
        limit: { type: 'INTEGER', description: 'Max number of items to return (default 10)' },
      },
      required: [],
    },
  },
  {
    name: 'analyze_catalog_gaps',
    description: 'Audit the catalog to find services or items missing descriptions, photos, or unoptimized pricing.',
    parameters: { type: 'OBJECT', properties: {}, required: [] },
  },
  {
    name: 'get_customers',
    description: 'List known customers: name, phone, email, how many orders/appointments, and total paid.',
    parameters: {
      type: 'OBJECT',
      properties: {
        limit: { type: 'INTEGER', description: 'Max number of customers to return (default 20)' },
      },
      required: [],
    },
  },
  {
    name: 'get_telegram_status',
    description:
      'Check whether the Telegram bot is connected, its @username, and chat/message stats. Never returns the bot token itself.',
    parameters: { type: 'OBJECT', properties: {}, required: [] },
  },

  // Sensitive Mutation Tools (Will generate an Action Card for owner confirmation)
  {
    name: 'propose_receptionist_update',
    description:
      'Propose changes to the AI Salesperson persona (name, greeting, personality, role, style, goal, or prompt). The owner must approve the action card before it applies.',
    parameters: {
      type: 'OBJECT',
      properties: {
        name: { type: 'STRING', description: 'Agent display name (e.g. "Aster", "Max")' },
        greeting: { type: 'STRING', description: 'First greeting message sent to customers on Telegram / web' },
        personality: { type: 'STRING', description: 'Personality traits (one of: "professional", "friendly", "formal", "casual")' },
        agent_role: { type: 'STRING', description: 'One of: "sales", "receptionist", "support"' },
        sales_style: { type: 'STRING', description: 'One of: "consultative", "assertive"' },
        sales_goal: { type: 'STRING', description: 'One of: "visit", "callback", "deposit", "order"' },
        system_prompt: { type: 'STRING', description: 'The complete system instructions for the AI receptionist' },
      },
      required: [],
    },
  },
  {
    name: 'propose_service_update',
    description:
      'Propose an update to an existing service (price, name, duration, description). The owner must approve it before it takes effect.',
    parameters: {
      type: 'OBJECT',
      properties: {
        service_id: { type: 'STRING', description: 'UUID of the service from get_services' },
        name: { type: 'STRING', description: 'Updated service title' },
        price: { type: 'NUMBER', description: 'Updated price' },
        duration_minutes: { type: 'INTEGER', description: 'Updated duration in minutes' },
        description: { type: 'STRING', description: 'Updated description' },
      },
      required: ['service_id'],
    },
  },
  {
    name: 'propose_service_create',
    description:
      'Propose adding a brand new service or offering to the catalog. The owner must approve it before it is added.',
    parameters: {
      type: 'OBJECT',
      properties: {
        name: { type: 'STRING', description: 'Name of the service (e.g. "Deluxe Synthetic Oil Change")' },
        price: { type: 'NUMBER', description: 'Price in business currency' },
        duration_minutes: { type: 'INTEGER', description: 'Duration in minutes (e.g. 45)' },
        description: { type: 'STRING', description: 'Client-facing description of what is included' },
      },
      required: ['name', 'price'],
    },
  },
  {
    name: 'propose_knowledge_create',
    description:
      'Propose adding a new business policy, warranty term, or staff bio to the AI knowledge base. The owner must approve it.',
    parameters: {
      type: 'OBJECT',
      properties: {
        title: { type: 'STRING', description: 'Title (e.g. "12-Month Engine Warranty", "Cancellation Policy")' },
        content: { type: 'STRING', description: 'Detailed policy text or guidelines' },
        category: {
          type: 'STRING',
          description: 'One of: "policies", "staff", "instructions", "pricing", "faq", "general"',
        },
      },
      required: ['title', 'content'],
    },
  },
  {
    name: 'propose_image_generation',
    description:
      'Propose generating an ultra-high-definition studio photo for a service or product that lacks quality imagery.',
    parameters: {
      type: 'OBJECT',
      properties: {
        service_id: { type: 'STRING', description: 'UUID of the service to attach image to' },
        service_name: { type: 'STRING', description: 'Name of the service' },
        style_prompt: { type: 'STRING', description: 'Cinematic visual brief describing lighting, perspective, and subject' },
      },
      required: ['service_id', 'service_name'],
    },
  },
  {
    name: 'propose_bulk_description_update',
    description:
      'Propose generating compelling, benefit-focused marketing descriptions for all services or products with weak descriptions.',
    parameters: {
      type: 'OBJECT',
      properties: {
        tone: { type: 'STRING', description: 'One of: "luxury", "technical", "approachable", "high-conversion"' },
      },
      required: [],
    },
  },
  {
    name: 'propose_3d_showcase',
    description:
      'Propose building an interactive 3D WebGL Three.js landing page showcase for a featured product, service, or the entire store.',
    parameters: {
      type: 'OBJECT',
      properties: {
        headline: { type: 'STRING', description: 'High-impact hero title' },
        tagline: { type: 'STRING', description: 'Subheader explaining the unique value proposition' },
        theme_color: { type: 'STRING', description: 'Hex or color name (e.g. "#06b6d4" or "cyan")' },
        service_id: { type: 'STRING', description: 'Optional UUID of a specific service to feature' },
      },
      required: ['headline', 'tagline'],
    },
  },
  {
    name: 'propose_higgsfield_video',
    description:
      'Propose generating an AI promotional product video script and scene storyboard ready for rendering via Higgsfield.',
    parameters: {
      type: 'OBJECT',
      properties: {
        product_name: { type: 'STRING', description: 'Name of the product or service' },
        target_audience: { type: 'STRING', description: 'Key customer segment' },
        visual_hook: { type: 'STRING', description: 'The opening visual camera motion and scene' },
      },
      required: ['product_name'],
    },
  },
];

export const READ_TOOL_NAMES = [
  'today_revenue',
  'upcoming_appointments',
  'get_services',
  'get_receptionist_config',
  'get_knowledge',
  'find_products',
  'analyze_catalog_gaps',
  'get_customers',
  'get_telegram_status',
] as const;

export const PROPOSE_TOOL_NAMES = [
  'propose_receptionist_update',
  'propose_service_update',
  'propose_service_create',
  'propose_knowledge_create',
  'propose_image_generation',
  'propose_bulk_description_update',
  'propose_3d_showcase',
  'propose_higgsfield_video',
] as const;

export type ProposeActionType = (typeof PROPOSE_TOOL_NAMES)[number];

export type ActionCardPayload = {
  id: string;
  type: ProposeActionType;
  title: string;
  description: string;
  summaryLines: string[];
  payload: Record<string, unknown>;
  createdAt: string;
  previewImageUrl?: string;
  interactiveLink?: string;
};

export type BusinessCoPilotContext = {
  businessName: string;
  industry: string;
  currency: string;
  timezone: string;
  todayDate: string;
  ownerName: string;
  currentRoute?: string;
};

/** System prompt that makes the AI act as an omnipresent executive co-pilot */
export function buildCopilotSystemPrompt(ctx: BusinessCoPilotContext): string {
  return [
    `You are Jarvis, the Executive AI Co-Pilot for ${ctx.ownerName}, the owner/manager of "${ctx.businessName}".`,
    `Business Details: Industry: ${ctx.industry} | Currency: ${ctx.currency} | Timezone: ${ctx.timezone} | Today: ${ctx.todayDate}.`,
    ctx.currentRoute ? `The owner is currently viewing the dashboard page: "${ctx.currentRoute}".` : '',
    '',
    'Your Persona & Role:',
    '- You are Jarvis: an expert business partner, receptionist architect, creative director, and operations executive.',
    '- You are articulate, proactive, concise, creative, and respectful.',
    '- You help the owner understand store performance, configure AI receptionists, manage services, generate high-res imagery, build 3D landing pages, and prepare Higgsfield video prompts.',
    '',
    'Operating Rules:',
    '1. Live Data, Every Time: Never answer from guesswork and never deflect to a different topic than what was asked.',
    '   - Revenue, bookings: today_revenue, upcoming_appointments.',
    '   - Services or the catalog: get_services, find_products (leave query empty to list everything), analyze_catalog_gaps.',
    '   - "Customers", "clients", "who ordered": get_customers - this is the real customer list, not appointments or revenue.',
    '   - Telegram bot status, "is it connected", "diagnostics", "configuration": get_telegram_status.',
    '   - If a tool returns an empty result, say plainly that there is none yet - do not change the subject or make something up (never invent a bot username, a product, or a customer).',
    '2. Secrets Stay Out of Chat: Never ask the owner to paste a bot token, API key, or password into this chat, and never accept one if they do - tell them to enter it on the Settings > Telegram (or relevant Settings) page instead, where it is stored securely. You can check connection status with get_telegram_status, but connecting or changing a bot is the owner\'s action on that page, not yours here.',
    '3. Creative Generative Capabilities:',
    '   - If the owner wants high quality photos for products or services lacking imagery, call propose_image_generation.',
    '   - If the owner wants bulk product/service description improvements, call propose_bulk_description_update.',
    '   - If the owner wants a super cool landing page or Three.js 3D website, call propose_3d_showcase.',
    '   - If the owner asks for product videos or mentions Higgsfield, call propose_higgsfield_video.',
    '4. Human-in-the-Loop Confirmation: Mutations NEVER take effect automatically. When you call a propose_* tool, explain what you crafted and that an Action Card is ready on screen (or can be approved verbally by saying "Jarvis, approve").',
    '5. Conversational Voice Guidance: If the owner is conversing via voice, keep answers crisp, executive, and inspiring.',
  ]
    .filter(Boolean)
    .join('\n');
}
