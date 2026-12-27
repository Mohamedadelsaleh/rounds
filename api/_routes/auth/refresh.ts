import { ObjectId } from 'mongodb';
import type { VercelRequest, VercelResponse } from '@vercel/node';

import { getDb } from '../../_lib/db';
import { hashToken, newRefreshToken, refreshExpiry, signAccessToken } from '../../_lib/auth';
import { fail, json, readJson, requireMethod } from '../../_lib/http';

type Body = { refreshToken?: string; deviceId?: string };

type RefreshDoc = {
  _id?: ObjectId;
  userId: unknown;
  tokenHash: string;
  deviceId: string;
  issuedAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
};

/** Rotates on every use. A token presented twice means it was stolen, so the whole chain is revoked. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireMethod(req, res, 'POST')) return;

  const body = await readJson<Body>(req);
  if (!body?.refreshToken) {
    fail(res, 400, 'invalid_request', 'A refresh token is required.');
    return;
  }

  const db = await getDb();
  const tokens = db.collection<RefreshDoc>('refreshTokens');
  const current = await tokens.findOne({ tokenHash: hashToken(body.refreshToken) });

  if (!current) {
    fail(res, 401, 'invalid_refresh', 'That session has ended. Sign in again.');
    return;
  }

  if (current.revokedAt) {
    await tokens.updateMany({ userId: current.userId, revokedAt: null }, { $set: { revokedAt: new Date() } });
    fail(res, 401, 'refresh_reused', 'That session was already replaced. Sign in again.');
    return;
  }

  if (current.expiresAt.getTime() < Date.now()) {
    fail(res, 401, 'refresh_expired', 'That session has expired. Sign in again.');
    return;
  }

  const nextToken = newRefreshToken();
  await tokens.updateOne({ _id: current._id! }, { $set: { revokedAt: new Date() } });
  await tokens.insertOne({
    userId: current.userId,
    tokenHash: hashToken(nextToken),
    deviceId: body.deviceId ?? current.deviceId,
    issuedAt: new Date(),
    expiresAt: refreshExpiry(),
    revokedAt: null,
  });

  const accessToken = await signAccessToken(db, String(current.userId));
  json(res, 200, { accessToken, refreshToken: nextToken });
}
