import { hash as argonHash, Algorithm } from '@node-rs/argon2';
import type { VercelRequest, VercelResponse } from '@vercel/node';

import { getDb } from '../../_lib/db';
import { fail, json, readJson, requireMethod } from '../../_lib/http';

type Body = { email?: string; password?: string; name?: string };

const MIN_PASSWORD = 10;

/**
 * POST /api/auth/register
 *
 * Creates an account and one private starter site, so a new inspector signs in to something they
 * can use rather than an empty screen.
 *
 * The answer never says whether the email was already taken. Both paths return the same 201 and
 * the same body: if the address exists the account is left alone and the caller learns nothing.
 * Signing in afterwards is what tells them whether the account is theirs.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireMethod(req, res, 'POST')) return;

  const body = await readJson<Body>(req);
  const email = body?.email?.trim().toLowerCase();
  const password = body?.password ?? '';
  const name = body?.name?.trim() || 'Inspector';

  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    fail(res, 400, 'invalid_email', 'That does not look like an email address.');
    return;
  }
  if (password.length < MIN_PASSWORD) {
    fail(res, 400, 'weak_password', `Use at least ${MIN_PASSWORD} characters for the password.`);
    return;
  }

  const db = await getDb();
  const users = db.collection('users');

  // The index is the duplicate check that cannot be raced: two sign-ups at the same moment both
  // reach insertOne and exactly one of them wins.
  await users.createIndex({ email: 1 }, { unique: true });

  const passwordHash = await argonHash(password, { algorithm: Algorithm.Argon2id });

  const accepted = () => json(res, 201, { ok: true, message: 'Account created. Sign in with the email and password you just chose.' });

  let userId: unknown = null;
  try {
    const result = await users.insertOne({
      email,
      passwordHash,
      name,
      role: 'inspector',
      createdAt: new Date(),
      lastLoginAt: null,
    });
    userId = result.insertedId;
  } catch (error) {
    const code = (error as { code?: number }).code;
    if (code === 11000) {
      // Taken. Same answer as success, on purpose.
      accepted();
      return;
    }
    throw error;
  }

  // A starter site, private to this account: the first thing they see is theirs.
  await db.collection('sites').insertOne({
    name: 'My first site',
    client: 'My company',
    address: { line1: 'Add the address', city: 'Add the city', region: '' },
    inspectorIds: [userId],
    lastInspection: null,
    createdAt: new Date(),
  });
  await db.collection('sites').createIndex({ inspectorIds: 1 });

  accepted();
}
