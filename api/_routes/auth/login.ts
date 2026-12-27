import { verify as argonVerify } from '@node-rs/argon2';
import type { VercelRequest, VercelResponse } from '@vercel/node';

import { getDb } from '../../_lib/db';
import { hashToken, newRefreshToken, refreshExpiry, signAccessToken } from '../../_lib/auth';
import { fail, json, readJson, requireMethod } from '../../_lib/http';

type Body = { email?: string; password?: string; deviceId?: string };

type User = {
  _id: unknown;
  email: string;
  passwordHash: string;
  name: string;
  role: 'inspector' | 'supervisor';
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireMethod(req, res, 'POST')) return;

  const body = await readJson<Body>(req);
  const email = body?.email?.trim().toLowerCase();
  const password = body?.password;
  if (!email || !password) {
    fail(res, 400, 'invalid_request', 'Email and password are both required.');
    return;
  }

  const db = await getDb();
  const users = db.collection<User>('users');
  const user = await users.findOne({ email });

  // One message for a wrong email and a wrong password: never confirm which accounts exist.
  const generic = () => fail(res, 401, 'invalid_credentials', 'That email and password do not match.');

  if (!user) {
    generic();
    return;
  }

  const ok = await argonVerify(user.passwordHash, password).catch(() => false);
  if (!ok) {
    generic();
    return;
  }

  const accessToken = await signAccessToken(db, String(user._id));
  const refreshToken = newRefreshToken();
  await db.collection('refreshTokens').insertOne({
    userId: user._id,
    tokenHash: hashToken(refreshToken),
    deviceId: body?.deviceId ?? 'unknown',
    issuedAt: new Date(),
    expiresAt: refreshExpiry(),
    revokedAt: null,
  });

  await users.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } });

  json(res, 200, {
    accessToken,
    refreshToken,
    user: { id: String(user._id), email: user.email, name: user.name, role: user.role },
  });
}
