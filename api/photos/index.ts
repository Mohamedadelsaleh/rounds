import type { VercelRequest, VercelResponse } from '@vercel/node';

import { getDb } from '../_lib/db';
import { requireUser } from '../_lib/guard';
import { fail, json, readJson, requireMethod } from '../_lib/http';

type Body = {
  /** The compressed image, base64, without a data: prefix. */
  data?: string;
  contentType?: string;
  width?: number;
  height?: number;
};

/** 2 MB of encoded bytes. The app compresses to roughly 200 KB, so this is a ceiling, not a target. */
const MAX_BYTES = 2 * 1024 * 1024;
const ALLOWED = new Set(['image/jpeg', 'image/png']);

/**
 * POST /api/photos
 *
 * Stores one photo for the signed-in inspector and returns its id. Photos live in the same
 * database as everything else: no third-party account, no card, nothing to expire. The bytes are
 * only ever served back through GET /api/photos/:id, which checks the owner.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireMethod(req, res, 'POST')) return;
  const userId = await requireUser(req, res);
  if (!userId) return;

  const body = await readJson<Body>(req);
  const data = typeof body?.data === 'string' ? body.data : '';
  const contentType = typeof body?.contentType === 'string' ? body.contentType : 'image/jpeg';

  if (!data) {
    fail(res, 400, 'no_photo', 'Send the photo as base64 in data.');
    return;
  }
  if (!ALLOWED.has(contentType)) {
    fail(res, 400, 'bad_type', 'Only image/jpeg and image/png are accepted.');
    return;
  }

  let bytes: Buffer;
  try {
    bytes = Buffer.from(data, 'base64');
  } catch {
    fail(res, 400, 'bad_encoding', 'That photo is not valid base64.');
    return;
  }
  if (bytes.byteLength === 0) {
    fail(res, 400, 'empty_photo', 'That photo is empty.');
    return;
  }
  if (bytes.byteLength > MAX_BYTES) {
    fail(res, 413, 'too_large', `Photos are limited to ${Math.round(MAX_BYTES / 1024)} KB after compression.`);
    return;
  }

  const db = await getDb();
  const result = await db.collection('photos').insertOne({
    inspectorId: userId,
    contentType,
    bytes,
    byteSize: bytes.byteLength,
    width: typeof body?.width === 'number' ? body.width : null,
    height: typeof body?.height === 'number' ? body.height : null,
    createdAt: new Date(),
  });

  json(res, 201, {
    id: String(result.insertedId),
    url: `/api/photos/${String(result.insertedId)}`,
    byteSize: bytes.byteLength,
  });
}
