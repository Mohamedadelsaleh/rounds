import type { VercelRequest, VercelResponse } from '@vercel/node';

import { getDb } from '../../_lib/db';
import { requireUser } from '../../_lib/guard';
import { json, requireMethod } from '../../_lib/http';

type Site = {
  _id: unknown;
  name: string;
  client: string;
  address: { line1: string; city: string; region?: string };
  inspectorIds: unknown[];
  lastInspection?: { submittedAt: Date; score: { passed: number; total: number } } | null;
};

/** GET /api/sites?q= - the sites this inspector is assigned to. Never more than 50 rows. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireMethod(req, res, 'GET')) return;

  const userId = await requireUser(req, res);
  if (!userId) return;

  const db = await getDb();
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

  const filter: Record<string, unknown> = { inspectorIds: userId };
  if (q) {
    filter.$or = [
      { name: { $regex: q, $options: 'i' } },
      { client: { $regex: q, $options: 'i' } },
      { 'address.city': { $regex: q, $options: 'i' } },
    ];
  }

  const sites = await db
    .collection<Site>('sites')
    .find(filter)
    .sort({ name: 1 })
    .limit(50)
    .toArray();

  json(res, 200, {
    count: sites.length,
    sites: sites.map((site) => ({
      id: String(site._id),
      name: site.name,
      client: site.client,
      address: site.address,
      lastInspection: site.lastInspection
        ? { submittedAt: site.lastInspection.submittedAt, score: site.lastInspection.score }
        : null,
    })),
  });
}
