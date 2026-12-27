import type { VercelRequest, VercelResponse } from '@vercel/node';

import { fail } from '../_lib/http';
import sitesId from '../_routes/catalog/sites-id';
import sitesIndex from '../_routes/catalog/sites-index';
import templatesId from '../_routes/catalog/templates-id';

/**
 * The catalog group: sites and the checklist templates attached to them.
 *
 * /api/sites, /api/sites/:id and /api/templates/:id keep their public URLs through rewrites in
 * vercel.json; the handlers below are the same files that used to be their own functions.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  const path = Array.isArray(req.query.path) ? req.query.path.filter(Boolean) : [];

  if (path[0] === 'sites' && path.length === 1) return sitesIndex(req, res);
  if (path[0] === 'sites' && path.length === 2) {
    req.query.id = path[1];
    return sitesId(req, res);
  }
  if (path[0] === 'templates' && path.length === 2) {
    req.query.id = path[1];
    return templatesId(req, res);
  }

  fail(res, 404, 'not_found', 'No such catalog route.');
}
