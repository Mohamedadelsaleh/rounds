import type { VercelRequest } from '@vercel/node';

/**
 * The path segments an optional catch-all was called with.
 *
 * Vercel does not hand these over in one shape: a catch-all can arrive as an array, as a single
 * string, or not at all, and a value that is not normalised here silently falls through every
 * branch in a group dispatcher and answers 405. That is exactly how the photo upload answered
 * 405 with a valid body and no token.
 */
export function segments(req: VercelRequest): string[] {
  const raw = (req.query as Record<string, unknown>).path;
  if (Array.isArray(raw)) return raw.filter((part) => typeof part === 'string' && part.length > 0) as string[];
  if (typeof raw === 'string' && raw.length > 0) return raw.split('/').filter(Boolean);
  return [];
}
