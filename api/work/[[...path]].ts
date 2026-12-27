import type { VercelRequest, VercelResponse } from '@vercel/node';

import { fail } from '../_lib/http';
import inspectionsId from '../_routes/work/inspections-id';
import inspectionsIndex from '../_routes/work/inspections-index';
import photos from '../_routes/work/photos';

/**
 * The work group: inspections and the photos attached to their answers.
 *
 * /api/inspections, /api/inspections/:id, /api/photos/upload and /api/photos/:id keep their
 * public URLs through rewrites in vercel.json. Everything this app does on site lives here, so
 * future work (the outbox sync, push registration, the dashboard) lands in this function too
 * instead of spending another slot.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  const path = Array.isArray(req.query.path) ? req.query.path.filter(Boolean) : [];

  if (path[0] === 'inspections' && path.length === 1) return inspectionsIndex(req, res);
  if (path[0] === 'inspections' && path.length === 2) {
    req.query.id = path[1];
    return inspectionsId(req, res);
  }
  if (path[0] === 'photos' && path.length === 2) {
    req.query.path = path.slice(1);
    return photos(req, res);
  }

  fail(res, 404, 'not_found', 'No such work route.');
}
