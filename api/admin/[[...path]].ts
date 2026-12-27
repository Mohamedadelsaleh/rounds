import type { VercelRequest, VercelResponse } from '@vercel/node';

import { fail } from '../_lib/http';
import dev from '../_routes/admin/dev';

/**
 * The admin group: the two seeding routes today, and whatever comes later that is not the
 * inspector's own work - team, audit, reports.
 *
 * /api/dev/seed and /api/dev/demo-data keep their public URLs through a rewrite in vercel.json.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  const path = Array.isArray(req.query.path) ? req.query.path.filter(Boolean) : [];

  if (path[0] === 'dev' && path.length === 2) {
    req.query.action = path[1];
    return dev(req, res);
  }

  fail(res, 404, 'not_found', 'No such admin route.');
}
