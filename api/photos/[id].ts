import { ObjectId } from 'mongodb';
import type { VercelRequest, VercelResponse } from '@vercel/node';

import { getDb } from '../_lib/db';
import { requireUser } from '../_lib/guard';
import { fail, requireMethod } from '../_lib/http';

/**
 * GET /api/photos/:id
 *
 * Serves one photo back to the inspector who took it. Anything else is a 404, not a 403, so the
 * route never confirms that someone else's photo exists.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireMethod(req, res, 'GET')) return;
  const userId = await requireUser(req, res);
  if (!userId) return;

  const id = typeof req.query.id === 'string' ? req.query.id : '';
  if (!ObjectId.isValid(id)) {
    fail(res, 400, 'invalid_id', 'That photo id is not valid.');
    return;
  }

  const db = await getDb();
  const photo = await db.collection('photos').findOne({ _id: new ObjectId(id), inspectorId: userId });
  if (!photo) {
    fail(res, 404, 'photo_not_found', 'That photo is not yours.');
    return;
  }

  const bytes = photo.bytes as unknown as Buffer;
  res.setHeader('content-type', (photo.contentType as string) ?? 'image/jpeg');
  res.setHeader('content-length', String(bytes.byteLength));
  res.setHeader('cache-control', 'private, max-age=31536000, immutable');
  res.status(200).send(bytes);
}
