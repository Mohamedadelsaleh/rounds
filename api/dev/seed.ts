import { hash as argonHash } from '@node-rs/argon2';
import { randomBytes } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';

import { getDb } from '../_lib/db';
import { fail, json, requireMethod } from '../_lib/http';

/**
 * POST /api/dev/seed
 *
 * Creates the demo inspector on an empty database and returns the generated password once.
 * It refuses as soon as any user exists, so it cannot be used to add accounts to a live app.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireMethod(req, res, 'POST')) return;

  const db = await getDb();
  const users = db.collection('users');

  const existing = await users.countDocuments();
  if (existing > 0) {
    fail(res, 409, 'already_seeded', 'This database already has accounts.');
    return;
  }

  await users.createIndex({ email: 1 }, { unique: true });
  await db.collection('refreshTokens').createIndex({ tokenHash: 1 }, { unique: true });
  await db.collection('refreshTokens').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });

  const password = randomBytes(9).toString('base64url');
  const now = new Date();

  const result = await users.insertOne({
    email: 'inspector@rounds.app',
    passwordHash: await argonHash(password),
    name: 'Demo Inspector',
    role: 'inspector',
    createdAt: now,
    lastLoginAt: null,
  });

  json(res, 201, {
    id: String(result.insertedId),
    email: 'inspector@rounds.app',
    password,
    note: 'Shown once. Sign in with it, then change it before this app is shared.',
  });
}
