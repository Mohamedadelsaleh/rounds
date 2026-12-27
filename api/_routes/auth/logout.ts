import type { VercelRequest, VercelResponse } from '@vercel/node';

import { getDb } from '../../_lib/db';
import { hashToken } from '../../_lib/auth';
import { fail, json, readJson, requireMethod } from '../../_lib/http';

type Body = { refreshToken?: string };

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireMethod(req, res, 'POST')) return;

  const body = await readJson<Body>(req);
  if (!body?.refreshToken) {
    fail(res, 400, 'invalid_request', 'A refresh token is required.');
    return;
  }

  const db = await getDb();
  await db
    .collection('refreshTokens')
    .updateOne({ tokenHash: hashToken(body.refreshToken), revokedAt: null }, { $set: { revokedAt: new Date() } });

  json(res, 200, { ok: true });
}
