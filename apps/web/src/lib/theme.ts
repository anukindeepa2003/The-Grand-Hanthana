import { DEFAULT_THEME_TOKENS, type ThemeTokens } from '@hanthana/shared';

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

function safeHex(value: unknown, fallback: string): string {
  return typeof value === 'string' && HEX_COLOR_RE.test(value) ? value : fallback;
}

export function buildThemeStyleCss(tokens?: Partial<ThemeTokens> | null): string {
  const t = { ...DEFAULT_THEME_TOKENS, ...(tokens ?? {}) };
  return `:root {
  --surface-canvas: ${safeHex(t.surfaceCanvas, DEFAULT_THEME_TOKENS.surfaceCanvas)};
  --surface-raised: ${safeHex(t.surfaceRaised, DEFAULT_THEME_TOKENS.surfaceRaised)};
  --surface-tint: ${safeHex(t.surfaceTint, DEFAULT_THEME_TOKENS.surfaceTint)};
  --surface-inverse: ${safeHex(t.surfaceInverse, DEFAULT_THEME_TOKENS.surfaceInverse)};
  --accent-primary: ${safeHex(t.accentPrimary, DEFAULT_THEME_TOKENS.accentPrimary)};
  --accent-primary-hover: ${safeHex(t.accentPrimaryHover, DEFAULT_THEME_TOKENS.accentPrimaryHover)};
  --accent-primary-pressed: ${safeHex(t.accentPrimaryPressed, DEFAULT_THEME_TOKENS.accentPrimaryPressed)};
  --accent-on-dark: ${safeHex(t.accentOnDark, DEFAULT_THEME_TOKENS.accentOnDark)};
  --ink-muted: ${safeHex(t.inkMuted, DEFAULT_THEME_TOKENS.inkMuted)};
  --ink-inverse-muted: ${safeHex(t.inkInverseMuted, DEFAULT_THEME_TOKENS.inkInverseMuted)};
  --border-subtle: ${safeHex(t.borderSubtle, DEFAULT_THEME_TOKENS.borderSubtle)};
  --border-strong: ${safeHex(t.borderStrong, DEFAULT_THEME_TOKENS.borderStrong)};
  --status-available: ${safeHex(t.statusAvailable, DEFAULT_THEME_TOKENS.statusAvailable)};
  --status-partial: ${safeHex(t.statusPartial, DEFAULT_THEME_TOKENS.statusPartial)};
  --status-unavailable: ${safeHex(t.statusUnavailable, DEFAULT_THEME_TOKENS.statusUnavailable)};
}`;
}
