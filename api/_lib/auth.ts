import { createHash, randomBytes } from 'node:crypto';
import { SignJWT, jwtVerify } from 'jose';
import type { Db } from 'mongodb';

const ACCESS_TTL_SECONDS = 15 * 60;
const REFRESH_TTL_DAYS = 30;

type Secret = { _id: string; value: string };

/**
 * The signing key bootstraps itself: generated once, stored in the database, cached per lambda.
 * That way the API needs no secret configured by hand, and rotating it revokes every session.
 */
async function signingKey(db: Db): Promise<Uint8Array> {
  const secrets = db.collection<Secret>('secrets');
  let doc = await secrets.findOne({ _id: 'jwt' });
  if (!doc) {
    doc = { _id: 'jwt', value: randomBytes(32).toString('base64url') };
    try {
      await secrets.insertOne(doc);
    } catch {
      doc = (await secrets.findOne({ _id: 'jwt' })) ?? doc;
    }
  }
  return new TextEncoder().encode(doc.value);
}

export async function signAccessToken(db: Db, userId: string): Promise<string> {
  const key = await signingKey(db);
  return new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TTL_SECONDS}s`)
    .sign(key);
}

export async function verifyAccessToken(db: Db, token: string): Promise<string | null> {
  try {
    const key = await signingKey(db);
    const { payload } = await jwtVerify(token, key);
    return typeof payload.sub === 'string' ? payload.sub : null;
  } catch {
    return null;
  }
}

export function newRefreshToken(): string {
  return randomBytes(32).toString('base64url');
}

/** Refresh tokens are stored hashed, never in the clear. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function refreshExpiry(from = new Date()): Date {
  return new Date(from.getTime() + REFRESH_TTL_DAYS * 24 * 60 * 60 * 1000);
}

export const ttl = { accessSeconds: ACCESS_TTL_SECONDS, refreshDays: REFRESH_TTL_DAYS };
