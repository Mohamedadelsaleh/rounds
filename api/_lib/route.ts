import type { VercelRequest } from '@vercel/node';

/**
 * The path segments a group catch-all was called with, after the group name.
 *
 * Vercel does not hand these over in one shape, and it does not hand them over at all for an
 * optional catch-all ([[...path]]) - the file deploys, the function runs, and every route inside
 * it answers 404 because the segments are missing. Two lessons are in here: use a required
 * catch-all, and never trust that the parameter arrived. The URL is the fallback, and it is the
 * one thing that is always true.
 */
export function segments(req: VercelRequest): string[] {
  const raw = (req.query as Record<string, unknown>).path;
  if (Array.isArray(raw)) {
    const parts = raw.filter((part): part is string => typeof part === 'string' && part.length > 0);
    if (parts.length > 0) return parts;
  } else if (typeof raw === 'string' && raw.length > 0) {
    return raw.split('/').filter(Boolean);
  }

  // /api/<group>/<rest> - the rest is what the dispatcher needs.
  const path = (req.url ?? '').split('?')[0];
  const parts = path.split('/').filter(Boolean);
  return parts.slice(2);
}
