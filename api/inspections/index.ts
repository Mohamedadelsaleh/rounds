import { ObjectId } from 'mongodb';
import type { VercelRequest, VercelResponse } from '@vercel/node';

import { getDb } from '../_lib/db';
import { requireUser } from '../_lib/guard';
import { fail, json, readJson, requireMethod } from '../_lib/http';

type Body = { clientRef?: string; siteId?: string; templateId?: string };

/** GET /api/inspections - the inspector's own submissions, newest first. */
export async function listInspections(req: VercelRequest, res: VercelResponse) {
  const userId = await requireUser(req, res);
  if (!userId) return;

  const db = await getDb();
  const rows = await db
    .collection('inspections')
    .find({ inspectorId: userId })
    .sort({ startedAt: -1 })
    .limit(50)
    .toArray();

  json(res, 200, {
    count: rows.length,
    inspections: rows.map((row) => {
      const responses = (row.responses ?? []) as { photoUrls?: string[] }[];
      const photoUrls = responses.flatMap((response) => response.photoUrls ?? []);
      return {
        id: String(row._id),
        siteId: String(row.siteId),
        siteName: row.siteName,
        templateName: row.templateName,
        status: row.status,
        startedAt: row.startedAt,
        submittedAt: row.submittedAt ?? null,
        score: row.score ?? null,
        // The list promises the score and the photos, so it carries both.
        photoCount: photoUrls.length,
        firstPhotoUrl: photoUrls[0] ?? null,
      };
    }),
  });
}

/** POST /api/inspections - start a draft. Idempotent on clientRef, so a retried tap cannot make two. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === 'GET') return listInspections(req, res);
  if (!requireMethod(req, res, 'POST')) return;

  const userId = await requireUser(req, res);
  if (!userId) return;

  const body = await readJson<Body>(req);
  if (!body?.clientRef || !body.siteId || !body.templateId) {
    fail(res, 400, 'invalid_request', 'A site, a checklist and a client reference are all required.');
    return;
  }
  if (!ObjectId.isValid(body.siteId) || !ObjectId.isValid(body.templateId)) {
    fail(res, 400, 'invalid_id', 'That site or checklist id is not valid.');
    return;
  }

  const db = await getDb();
  const existing = await db.collection('inspections').findOne({ inspectorId: userId, clientRef: body.clientRef });
  if (existing) {
    json(res, 200, { id: String(existing._id), status: existing.status, resumed: true });
    return;
  }

  const site = await db.collection('sites').findOne({ _id: new ObjectId(body.siteId), inspectorIds: userId });
  if (!site) {
    fail(res, 404, 'site_not_found', 'That site is not in your list.');
    return;
  }
  const template = await db.collection('templates').findOne({ _id: new ObjectId(body.templateId) });
  if (!template) {
    fail(res, 404, 'template_not_found', 'That checklist no longer exists.');
    return;
  }

  const now = new Date();
  const result = await db.collection('inspections').insertOne({
    clientRef: body.clientRef,
    siteId: site._id,
    siteName: site.name,
    templateId: template._id,
    templateName: template.name,
    templateVersion: template.version,
    inspectorId: userId,
    status: 'draft',
    startedAt: now,
    submittedAt: null,
    responses: [],
    score: null,
  });
  await db.collection('inspections').createIndex({ inspectorId: 1, clientRef: 1 }, { unique: true });

  json(res, 201, { id: String(result.insertedId), status: 'draft', resumed: false });
}
