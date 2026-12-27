import { ObjectId } from 'mongodb';
import type { VercelRequest, VercelResponse } from '@vercel/node';

import { getDb } from '../../_lib/db';
import { requireUser } from '../../_lib/guard';
import { fail, json, requireMethod } from '../../_lib/http';

/** GET /api/templates/:id - the full checklist, sections and items included. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireMethod(req, res, 'GET')) return;
  const userId = await requireUser(req, res);
  if (!userId) return;

  const id = typeof req.query.id === 'string' ? req.query.id : '';
  if (!ObjectId.isValid(id)) {
    fail(res, 400, 'invalid_id', 'That checklist id is not valid.');
    return;
  }

  const db = await getDb();
  const template = await db.collection('templates').findOne({ _id: new ObjectId(id) });
  if (!template) {
    fail(res, 404, 'template_not_found', 'That checklist no longer exists.');
    return;
  }

  json(res, 200, {
    id: String(template._id),
    name: template.name,
    version: template.version,
    sections: template.sections,
  });
}
