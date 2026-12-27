import type { VercelRequest, VercelResponse } from '@vercel/node';

import { getDb } from './_lib/db';
import { json, requireMethod } from './_lib/http';

/** GET /api/health - proves the function runs and the database answers, without leaking anything. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireMethod(req, res, 'GET')) return;
  const started = Date.now();
  try {
    const db = await getDb();
    await db.command({ ping: 1 });
    json(res, 200, { ok: true, db: db.databaseName, ms: Date.now() - started, commit: process.env.VERCEL_GIT_COMMIT_SHA ?? null });
  } catch (error) {
    json(res, 503, {
      ok: false,
      error: { code: 'db_unavailable', message: 'The database did not answer.' },
      ms: Date.now() - started,
    });
  }
}
