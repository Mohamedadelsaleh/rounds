import { ObjectId } from 'mongodb';
import type { VercelRequest, VercelResponse } from '@vercel/node';

import { getDb } from '../../_lib/db';
import { requireUser } from '../../_lib/guard';
import { fail, json, requireMethod } from '../../_lib/http';

type Template = {
  _id: unknown;
  name: string;
  version: number;
  sections: { key: string; title: string; items: unknown[] }[];
};

/** GET /api/sites/:id - one site plus the checklists an inspector can start on it. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireMethod(req, res, 'GET')) return;

  const userId = await requireUser(req, res);
  if (!userId) return;

  const id = typeof req.query.id === 'string' ? req.query.id : '';
  if (!ObjectId.isValid(id)) {
    fail(res, 400, 'invalid_id', 'That site id is not valid.');
    return;
  }

  const db = await getDb();
  const site = await db.collection('sites').findOne({ _id: new ObjectId(id), inspectorIds: userId });
  if (!site) {
    // Same answer whether it does not exist or is not theirs: never leak which sites exist.
    fail(res, 404, 'site_not_found', 'That site is not in your list.');
    return;
  }

  const templates = await db
    .collection<Template>('templates')
    .find({})
    .sort({ name: 1 })
    .limit(20)
    .toArray();

  json(res, 200, {
    id: String(site._id),
    name: site.name,
    client: site.client,
    address: site.address,
    lastInspection: site.lastInspection
      ? { submittedAt: site.lastInspection.submittedAt, score: site.lastInspection.score }
      : null,
    templates: templates.map((template) => ({
      id: String(template._id),
      name: template.name,
      version: template.version,
      sections: template.sections.length,
      items: template.sections.reduce((total, section) => total + section.items.length, 0),
    })),
  });
}
