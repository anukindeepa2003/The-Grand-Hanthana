/**
 * Replaces {{key}} placeholders with values from vars, removing unknown placeholders cleanly.
 */
export function renderTemplate(
  template: string,
  vars: Record<string, string | number>,
): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (_match, key: string) => {
    if (Object.prototype.hasOwnProperty.call(vars, key)) {
      const val = vars[key];
      if (val !== undefined && val !== null) {
        return String(val);
      }
    }
    return '';
  });
}

/**
 * Builds a wa.me deep-link URL with normalized digits and URL-encoded message text.
 */
export function buildWhatsAppUrl(phoneDigits: string, message: string): string {
  const normalized = phoneDigits.replace(/\D/g, '');
  if (!normalized) {
    throw new Error('WhatsApp phone number must contain at least one digit');
  }
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}
