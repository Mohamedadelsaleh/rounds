import { ObjectId } from 'mongodb';
import type { VercelRequest, VercelResponse } from '@vercel/node';

import { getDb } from '../../_lib/db';
import { requireUser } from '../../_lib/guard';
import { fail, json, readJson, requireMethod } from '../../_lib/http';
import { segments } from '../../_lib/route';

type Body = {
  /** The compressed image, base64, without a data: prefix. */
  data?: string;
  contentType?: string;
  width?: number;
  height?: number;
};

/**
 * /api/photos and /api/photos/:id
 *
 * One serverless function for both verbs on purpose: the free plan allows twelve functions per
 * deployment and the app sits on that ceiling, so a route that only ever needs two small branches
 * does not get two files. POST stores one compressed photo for the signed-in inspector, GET serves
 * it back to its owner and answers 404 for anyone else.
 */
const MAX_BYTES = 2 * 1024 * 1024;
const ALLOWED = new Set(['image/jpeg', 'image/png']);

/**
 * POST /api/photos
 *
 * Stores one photo for the signed-in inspector and returns its id. Photos live in the same
 * database as everything else: no third-party account, no card, nothing to expire. The bytes are
 * only ever served back through GET /api/photos/:id, which checks the owner.
 */
async function upload(req: VercelRequest, res: VercelResponse) {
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

async function serve(req: VercelRequest, res: VercelResponse) {
  if (!requireMethod(req, res, 'GET')) return;
  const userId = await requireUser(req, res);
  if (!userId) return;

  const id = Array.isArray(req.query.path) ? String(req.query.path[0] ?? '') : '';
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

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const path = segments(req, 'photos');
  // The handlers below read the id from req.query.path, and after a URL-derived match it is not
  // set there. Put it back so one shape reaches both the dispatcher and the handlers.
  req.query.path = path;
  // Vercel does not route the bare collection path to an optional catch-all, so the upload verb
  // lives on /api/photos/upload rather than on /api/photos itself. Same function, one segment.
  if (req.method === 'POST' && path.length === 1 && path[0] === 'upload') return upload(req, res);
  if (req.method === 'GET' && path.length === 1) return serve(req, res);
  res.setHeader('allow', 'GET, POST');
  fail(res, 405, 'method_not_allowed', 'POST /api/photos/upload to upload, GET /api/photos/:id to read one back.');
}
