// Pure helpers for the bot's message templates ({number}, {name}, …); safe in the browser too.

const PLACEHOLDER = /\{([a-z_][a-z0-9_]*)\}/gi;

/** The distinct {placeholder} names in a text, in order of first use. */
export function placeholders(text: string) {
  return [...new Set([...text.matchAll(PLACEHOLDER)].map(match => match[1]))];
}

/** Fills {placeholders} from vars; a placeholder without a value becomes empty. */
export function fillMessage(text: string, vars: Record<string, string | number> = {}) {
  return text.replace(PLACEHOLDER, (_whole, name: string) => String(vars[name] ?? ''));
}

/** The placeholders of `text` that the default text does not have. */
export function unknownPlaceholders(text: string, defaultText: string) {
  const allowed = new Set(placeholders(defaultText));
  return placeholders(text).filter(name => !allowed.has(name));
}
