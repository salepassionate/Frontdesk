import crypto from 'crypto';

export type TelegramUser = {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  is_premium?: boolean;
  photo_url?: string;
};

/**
 * Validates Telegram WebApp initData string using the business's Telegram Bot token.
 * Follows the official Telegram security specification:
 * https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 */
export function verifyTelegramWebAppData(initData: string, botToken: string): TelegramUser | null {
  if (!initData || !botToken) return null;

  try {
    const params = new URLSearchParams(initData);
    const hash = params.get('hash');
    if (!hash) return null;

    params.delete('hash');

    // Sort parameters alphabetically
    const dataCheckString = Array.from(params.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join('\n');

    // HMAC-SHA256(botToken, "WebAppData")
    const secretKey = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
    // HMAC-SHA256(secretKey, dataCheckString)
    const calculatedHash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');

    if (calculatedHash !== hash) {
      return null;
    }

    const userRaw = params.get('user');
    if (!userRaw) return null;

    return JSON.parse(userRaw) as TelegramUser;
  } catch (err) {
    console.error('Error verifying Telegram initData:', err);
    return null;
  }
}

/**
 * Fallback user parser for development or test previews.
 * If running in a regular web browser (outside Telegram), extracts a mock or preview user.
 */
export function parseInitDataOrMock(initData: string, botToken?: string): TelegramUser {
  if (initData && botToken) {
    const verified = verifyTelegramWebAppData(initData, botToken);
    if (verified) return verified;
  }

  // Graceful parse if testing without hash validation in local dev
  if (initData) {
    try {
      const params = new URLSearchParams(initData);
      const userRaw = params.get('user');
      if (userRaw) return JSON.parse(userRaw);
    } catch {
      // ignore
    }
  }

  // Default preview customer for local testing
  return {
    id: 99887766,
    first_name: 'Abebe',
    last_name: 'Bekele',
    username: 'abebe_customer',
    language_code: 'am',
  };
}
