import { ObjectId } from 'mongodb';
import type { VercelRequest, VercelResponse } from '@vercel/node';

import { getDb } from '../../_lib/db';
import { verifyAccessToken } from '../../_lib/auth';
import { bearer, fail, json, requireMethod } from '../../_lib/http';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireMethod(req, res, 'GET')) return;

  const token = bearer(req);
  if (!token) {
    fail(res, 401, 'missing_token', 'Sign in to continue.');
    return;
  }

  const db = await getDb();
  const userId = await verifyAccessToken(db, token);
  if (!userId) {
    fail(res, 401, 'invalid_token', 'That session has expired. Sign in again.');
    return;
  }

  const user = await db.collection('users').findOne(
    { _id: new ObjectId(userId) },
    { projection: { passwordHash: 0 } },
  );
  if (!user) {
    fail(res, 404, 'user_not_found', 'That account no longer exists.');
    return;
  }

  json(res, 200, {
    id: String(user._id),
    email: user.email,
    name: user.name,
    role: user.role,
  });
}
