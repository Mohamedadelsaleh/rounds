import type { VercelRequest, VercelResponse } from '@vercel/node';

import { fail } from '../_lib/http';
import { segments } from '../_lib/route';
import account from '../_routes/auth/account';
import login from '../_routes/auth/login';
import logout from '../_routes/auth/logout';
import refresh from '../_routes/auth/refresh';
import register from '../_routes/auth/register';

/**
 * The auth group: /api/auth/login, /api/auth/register, /api/auth/refresh, /api/auth/logout,
 * and /api/auth/account (DELETE - the signed-in person removing their own account).
 * /api/me stays its own file: it is already one segment, so it needs no group and no rewrite.
 *
 * One function for the group because the free plan allows twelve per deployment. The shape is a
 * single-segment parameter on purpose: a catch-all receives exactly one segment on this project
 * and nothing deeper, so /api/auth/[action] is the most a group function can be asked to do.
 * Route implementations live in api/_routes, which Vercel does not turn into functions.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  const path = segments(req, 'auth');
  const route = path[0];

  if (path.length === 1) {
    if (route === 'login') return login(req, res);
    if (route === 'account') return account(req, res);
    if (route === 'register') return register(req, res);
    if (route === 'refresh') return refresh(req, res);
    if (route === 'logout') return logout(req, res);
  }

  fail(res, 404, 'not_found', 'No such auth route.');
}
