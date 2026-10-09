import { HttpError } from './api-server';
import { query } from './db';

// Server-only. Embedded voice widgets (APP_SPEC C17).

export const WIDGET_POSITIONS = ['bottom-right', 'bottom-left'] as const;
export const WIDGET_THEMES = ['dark', 'light'] as const;

export const WIDGET_COLUMNS = `w.id, w.business_id, w.agent_id, w.name, w.position, w.color, w.greeting, w.theme, w.is_active,
  w.impressions, w.interactions, w.created_at, a.name as agent_name`;

export type WidgetRow = {
  id: string; business_id: string; agent_id: string | null; name: string; position: string; color: string;
  greeting: string; theme: 'dark' | 'light'; is_active: boolean; impressions: number; interactions: number;
  created_at: string; agent_name: string | null;
};

export type WidgetInput = { name: string; agent_id: string | null; position: string; color: string; greeting: string; theme: string; is_active: boolean };

export function parseWidget(body: Record<string, unknown>): WidgetInput {
  const name = String(body.name ?? '').trim().slice(0, 80);
  if (!name) throw new HttpError(400, 'Widget name is required.');
  const color = String(body.color ?? '').trim();
  if (!/^#[0-9a-f]{6}$/i.test(color)) throw new HttpError(400, 'Pick a colour like #991b1b.');
  const position = String(body.position ?? 'bottom-right');
  if (!(WIDGET_POSITIONS as readonly string[]).includes(position)) throw new HttpError(400, 'Unknown position.');
  const theme = String(body.theme ?? 'dark');
  if (!(WIDGET_THEMES as readonly string[]).includes(theme)) throw new HttpError(400, 'Unknown theme.');
  const agentId = typeof body.agent_id === 'string' && /^[0-9a-f-]{36}$/i.test(body.agent_id) ? body.agent_id : null;
  return {
    name, agent_id: agentId, position, color: color.toLowerCase(), theme,
    greeting: String(body.greeting ?? '').trim().slice(0, 300), is_active: body.is_active !== false,
  };
}

/** Public config for an embedded widget; null when missing or switched off. */
export async function publicWidget(widgetId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(widgetId)) return null;
  const [row] = await query<WidgetRow & { business_active: boolean }>(
    `select ${WIDGET_COLUMNS}, b.is_active as business_active
     from widgets w join businesses b on b.id = w.business_id left join agents a on a.id = w.agent_id where w.id = $1`,
    [widgetId],
  );
  return row && row.is_active && row.business_active ? row : null;
}
