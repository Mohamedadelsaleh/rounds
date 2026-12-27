import { ObjectId } from 'mongodb';
import type { VercelRequest, VercelResponse } from '@vercel/node';

import { getDb } from '../_lib/db';
import { requireUser } from '../_lib/guard';
import { fail, json, readJson, requireMethod } from '../_lib/http';

type Response = { itemKey: string; result?: 'pass' | 'fail' | 'na'; note?: string; photoUrls?: string[] };
type Body = { responses?: Response[] };

type Item = { key: string; type?: string; required?: boolean };

/**
 * The server computes the score from the answers. A client-sent score is never trusted.
 * Photo items are evidence, not pass/fail answers: they are never scored, but a required one
 * still blocks submit until it has at least one photo attached.
 */
function scoreResponses(sections: { items: Item[] }[], responses: Response[]) {
  const items = sections.flatMap((section) => section.items).filter((item) => item.type !== 'photo');
  const byKey = new Map(responses.map((response) => [response.itemKey, response]));
  let passed = 0;
  let failed = 0;
  let na = 0;
  const missing: string[] = [];

  for (const item of items) {
    const answer = byKey.get(item.key);
    // A note without a verdict is not an answer. The inspector's decision is the verdict, and
    // only the inspector sets it.
    if (!answer || !answer.result) {
      if (item.required) missing.push(item.key);
      continue;
    }
    if (answer.result === 'pass') passed += 1;
    else if (answer.result === 'fail') failed += 1;
    else na += 1;
  }

  const photoItems = sections.flatMap((section) => section.items).filter((item) => item.type === 'photo');
  for (const item of photoItems) {
    const answer = byKey.get(item.key);
    if (item.required && (answer?.photoUrls?.length ?? 0) === 0) missing.push(item.key);
  }

  return { passed, failed, na, total: items.length, missing };
}

/** GET one inspection with its template; PATCH the answers; POST .../submit freezes it. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  const userId = await requireUser(req, res);
  if (!userId) return;

  const id = typeof req.query.id === 'string' ? req.query.id : '';
  if (!ObjectId.isValid(id)) {
    fail(res, 400, 'invalid_id', 'That inspection id is not valid.');
    return;
  }

  const db = await getDb();
  const inspections = db.collection('inspections');
  const inspection = await inspections.findOne({ _id: new ObjectId(id), inspectorId: userId });
  if (!inspection) {
    fail(res, 404, 'inspection_not_found', 'That inspection is not yours.');
    return;
  }

  if (req.method === 'GET') {
    const template = await db.collection('templates').findOne({ _id: inspection.templateId });
    json(res, 200, {
      id: String(inspection._id),
      status: inspection.status,
      siteName: inspection.siteName,
      templateName: inspection.templateName,
      startedAt: inspection.startedAt,
      submittedAt: inspection.submittedAt ?? null,
      responses: inspection.responses ?? [],
      score: inspection.score ?? null,
      sections: template?.sections ?? [],
    });
    return;
  }

  if (req.method === 'PATCH') {
    if (inspection.status === 'submitted') {
      fail(res, 409, 'already_submitted', 'A submitted inspection cannot be changed.');
      return;
    }
    const body = await readJson<Body>(req);
    if (!Array.isArray(body?.responses)) {
      fail(res, 400, 'invalid_request', 'Send the answers as a list.');
      return;
    }
    // Evidence is checked, not trusted. Every photo id an answer points at must exist in the
    // photos collection AND belong to this inspector; a string that looks like an id proves
    // nothing, and a client can write any string it likes.
    const photoUrls = body.responses.flatMap((response) => response.photoUrls ?? []);
    const photoIds = [...new Set(photoUrls.map((url) => url.split('/').pop() ?? ''))];
    const invalid = photoIds.filter((id) => !ObjectId.isValid(id));
    if (invalid.length > 0) {
      fail(res, 400, 'bad_photo_url', 'Photos must be the ids this API returned.');
      return;
    }
    if (photoIds.length > 0) {
      const owned = await db.collection('photos').countDocuments({
        _id: { $in: photoIds.map((id) => new ObjectId(id)) },
        inspectorId: userId,
      });
      if (owned !== photoIds.length) {
        fail(res, 400, 'photo_not_found', 'One of those photos is not one of yours.');
        return;
      }
    }
    await inspections.updateOne({ _id: inspection._id }, { $set: { responses: body.responses, updatedAt: new Date() } });
    json(res, 200, { ok: true, responses: body.responses.length });
    return;
  }

  if (req.method === 'POST' && req.query.action === 'submit') {
    if (inspection.status === 'submitted') {
      json(res, 200, { ok: true, alreadySubmitted: true, score: inspection.score });
      return;
    }
    const template = await db.collection('templates').findOne({ _id: inspection.templateId });
    const sections = (template?.sections ?? []) as { items: Item[] }[];
    const stored = (inspection.responses ?? []) as Response[];
    const score = scoreResponses(sections, stored);

    if (score.missing.length > 0) {
      fail(res, 400, 'incomplete', `Still to answer: ${score.missing.length} required item(s).`);
      return;
    }

    // The answers were written earlier; the photos they point at are checked again here, so a
    // submitted inspection can never carry a photo id that this inspector does not own.
    const submittedPhotos = [...new Set(stored.flatMap((response) => response.photoUrls ?? []))];
    if (submittedPhotos.length > 0) {
      const ids = submittedPhotos.map((url) => url.split('/').pop() ?? '');
      if (ids.some((id) => !ObjectId.isValid(id))) {
        fail(res, 400, 'photo_not_found', 'One of those photos is not one of yours.');
        return;
      }
      const owned = await db.collection('photos').countDocuments({
        _id: { $in: ids.map((id) => new ObjectId(id)) },
        inspectorId: userId,
      });
      if (owned !== ids.length) {
        fail(res, 400, 'photo_not_found', 'One of those photos is not one of yours.');
        return;
      }
    }

    const submittedAt = new Date();
    await inspections.updateOne(
      { _id: inspection._id },
      { $set: { status: 'submitted', submittedAt, score: { passed: score.passed, failed: score.failed, na: score.na, total: score.total } } },
    );
    await db
      .collection('sites')
      .updateOne(
        { _id: inspection.siteId },
        { $set: { lastInspection: { submittedAt, score: { passed: score.passed, total: score.total } } } },
      );

    json(res, 200, { ok: true, submittedAt, score });
    return;
  }

  // A draft can be thrown away by the person who started it. Not a submitted inspection: that is
  // the record, and a record you can delete is not evidence of anything.
  if (req.method === 'DELETE') {
    if (inspection.status === 'submitted') {
      fail(res, 409, 'already_submitted', 'A submitted inspection cannot be deleted.');
      return;
    }
    const responses = (inspection.responses ?? []) as { photoUrls?: string[] }[];
    const photoIds = responses
      .flatMap((response) => response.photoUrls ?? [])
      .map((url) => url.split('/').pop() ?? '')
      .filter((photoId) => ObjectId.isValid(photoId));
    if (photoIds.length > 0) {
      await db.collection('photos').deleteMany({ _id: { $in: photoIds.map((photoId) => new ObjectId(photoId)) }, inspectorId: userId });
    }
    await inspections.deleteOne({ _id: inspection._id, inspectorId: userId });
    json(res, 200, { ok: true, discarded: String(inspection._id) });
    return;
  }

  res.setHeader('allow', 'GET, PATCH, POST, DELETE');
  fail(res, 405, 'method_not_allowed', 'Use GET, PATCH, DELETE, or POST with action=submit.');
}
