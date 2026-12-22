import type { VercelRequest, VercelResponse } from '@vercel/node';
import { ObjectId } from 'mongodb';

import { getDb } from './db';
import { verifyAccessToken } from './auth';
import { bearer, fail } from './http';

/** Resolves the signed-in user or answers 401 and returns null. */
export async function requireUser(req: VercelRequest, res: VercelResponse): Promise<ObjectId | null> {
  const token = bearer(req);
  if (!token) {
    fail(res, 401, 'missing_token', 'Sign in to continue.');
    return null;
  }
  const db = await getDb();
  const userId = await verifyAccessToken(db, token);
  if (!userId) {
    fail(res, 401, 'invalid_token', 'That session has expired. Sign in again.');
    return null;
  }
  return new ObjectId(userId);
}
