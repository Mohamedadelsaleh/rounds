import type { VercelRequest, VercelResponse } from '@vercel/node';

import { fail } from '../_lib/http';
import login from '../_routes/auth/login';
import logout from '../_routes/auth/logout';
import me from '../_routes/auth/me';
import refresh from '../_routes/auth/refresh';

/**
 * The auth group: /api/auth/login, /api/auth/refresh, /api/auth/logout, and /api/me.
 *
 * One serverless function serves the whole group because the free plan allows twelve functions
 * per deployment. The route implementations are unchanged and live in api/_routes, which Vercel
 * does not turn into functions. Public URLs are unchanged: the catch-all matches them directly,
 * and /api/me reaches this file through a rewrite in vercel.json.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  const path = Array.isArray(req.query.path) ? req.query.path.filter(Boolean) : [];
  const route = path[0];

  if (route === 'login' && path.length === 1) return login(req, res);
  if (route === 'refresh' && path.length === 1) return refresh(req, res);
  if (route === 'logout' && path.length === 1) return logout(req, res);
  if (route === 'me' && path.length === 1) return me(req, res);

  fail(res, 404, 'not_found', 'No such auth route.');
}
