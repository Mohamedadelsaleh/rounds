import type { VercelRequest } from '@vercel/node';

/**
 * The route segments a group function was called with, after the group name.
 *
 * Three shapes have to work here, and each one has caught this API out once:
 * - a direct call to a catch-all, /api/auth/login, where the parameter may or may not arrive
 * - a rewritten call, /api/sites -> /api/catalog/sites, where it never arrives and the URL is
 *   the only record of what was asked for
 * - an optional catch-all, which registers as a function but never receives anything at all
 *
 * So the URL is the source of truth and the parameter is only a shortcut.
 */
export function segments(req: VercelRequest, group: string): string[] {
  const raw = (req.query as Record<string, unknown>).path;
  if (Array.isArray(raw)) {
    const parts = raw.filter((part): part is string => typeof part === 'string' && part.length > 0);
    if (parts.length > 0) return parts;
  } else if (typeof raw === 'string' && raw.length > 0) {
    return raw.split('/').filter(Boolean);
  }

  const parts = (req.url ?? '').split('?')[0].split('/').filter(Boolean);
  const at = parts.indexOf(group);
  // /api/<group>/<rest> when called directly, /api/<rest> when reached through a rewrite.
  return at >= 0 ? parts.slice(at + 1) : parts.slice(1);
}
