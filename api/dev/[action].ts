import { hash as argonHash, verify as argonVerify } from '@node-rs/argon2';
import { ObjectId } from 'mongodb';
import { randomBytes } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';

import { getDb } from '../_lib/db';
import { fail, json, readJson, requireMethod } from '../_lib/http';

/**
 * /api/dev/seed, /api/dev/demo-data and /api/dev/reset-demo
 *
 * Both seed the empty demo database and both refuse once there is any data, so neither can ever
 * add accounts or overwrite work. They share one file because the free plan allows twelve
 * serverless functions per deployment and this route is one decision, not two.
 */
async function seed(req: VercelRequest, res: VercelResponse) {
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

async function demoData(req: VercelRequest, res: VercelResponse) {
  if (!requireMethod(req, res, 'POST')) return;

  const db = await getDb();
  const sites = db.collection('sites');
  if ((await sites.countDocuments()) > 0) {
    fail(res, 409, 'already_seeded', 'Sites already exist.');
    return;
  }

  const users = await db.collection('users').find({}).toArray();
  const inspectorIds = users.map((user) => user._id);

  const templates = [
    {
      name: 'Fire safety walk',
      version: 1,
      createdAt: new Date(),
      sections: [
        {
          key: 'extinguishers',
          title: 'Extinguishers',
          items: [
            { key: 'present', label: 'Extinguisher present and signed', type: 'pass_fail', required: true },
            { key: 'pressure', label: 'Pressure gauge in the green', type: 'pass_fail', required: true },
            { key: 'access', label: 'Access clear of obstruction', type: 'pass_fail', required: true },
          ],
        },
        {
          key: 'exits',
          title: 'Exits and signage',
          items: [
            { key: 'doors', label: 'Exit doors open freely', type: 'pass_fail', required: true },
            { key: 'signage', label: 'Illuminated exit signs working', type: 'pass_fail', required: true },
            { key: 'photo', label: 'Photo of the main exit', type: 'photo', required: true },
          ],
        },
      ],
    },
    {
      name: 'Weekly site condition',
      version: 1,
      createdAt: new Date(),
      sections: [
        {
          key: 'grounds',
          title: 'Grounds',
          items: [
            { key: 'litter', label: 'No litter in the yard', type: 'pass_fail', required: true },
            { key: 'lighting', label: 'External lighting working', type: 'pass_fail', required: true },
            { key: 'note', label: 'Anything else worth noting', type: 'pass_fail_note', required: false },
          ],
        },
      ],
    },
  ];

  const siteDocs = [
    {
      name: 'Northgate Depot',
      client: 'Northgate Logistics',
      address: { line1: '14 Dock Road', city: 'Alexandria', region: 'Alexandria' },
      inspectorIds,
      lastInspection: { submittedAt: new Date('2026-12-14T09:20:00Z'), score: { passed: 11, total: 12 } },
      createdAt: new Date(),
    },
    {
      name: 'Sidi Gaber Clinic',
      client: 'Cleo Health',
      address: { line1: '3 El Geish Road', city: 'Alexandria', region: 'Alexandria' },
      inspectorIds,
      lastInspection: null,
      createdAt: new Date(),
    },
    {
      name: 'Borg El Arab Warehouse 2',
      client: 'Northgate Logistics',
      address: { line1: 'Plot 27, Industrial Zone', city: 'Borg El Arab', region: 'Alexandria' },
      inspectorIds,
      lastInspection: { submittedAt: new Date('2026-12-09T13:05:00Z'), score: { passed: 8, total: 12 } },
      createdAt: new Date(),
    },
  ];

  const [siteResult, templateResult] = await Promise.all([
    sites.insertMany(siteDocs),
    db.collection('templates').insertMany(templates),
  ]);

  await sites.createIndex({ inspectorIds: 1 });

  json(res, 201, { sites: siteResult.insertedCount, templates: templateResult.insertedCount });
}

/**
 * POST /api/dev/reset-demo - clears one inspector's inspections and photos.
 *
 * The demo account is shared, so the demo filled up with test passes and junk answers. Deleting a
 * submitted inspection through the API is refused on purpose (a record you can delete is not
 * evidence), so cleaning the demo needs its own door - and that door is opened with the account's
 * own password, not with a flag anyone can send.
 */
async function resetDemo(req: VercelRequest, res: VercelResponse) {
  if (!requireMethod(req, res, 'POST')) return;

  const body = await readJson<{ email?: string; password?: string }>(req);
  if (!body?.email || !body?.password) {
    fail(res, 400, 'invalid_request', 'Send the account email and password.');
    return;
  }

  const db = await getDb();
  const user = await db.collection('users').findOne({ email: body.email.toLowerCase().trim() });
  if (!user) {
    fail(res, 401, 'invalid_credentials', 'That email and password do not match.');
    return;
  }
  const ok = await argonVerify(user.passwordHash as string, body.password).catch(() => false);
  if (!ok) {
    fail(res, 401, 'invalid_credentials', 'That email and password do not match.');
    return;
  }

  const owner = user._id as ObjectId;
  const inspections = await db.collection('inspections').find({ inspectorId: owner }).toArray();
  const photoIds = inspections
    .flatMap((inspection) => (inspection.responses ?? []) as { photoUrls?: string[] }[])
    .flatMap((response) => response.photoUrls ?? [])
    .map((url) => url.split('/').pop() ?? '')
    .filter(Boolean);

  const deletedInspections = await db.collection('inspections').deleteMany({ inspectorId: owner });
  const deletedPhotos = photoIds.length
    ? await db.collection('photos').deleteMany({ inspectorId: owner })
    : { deletedCount: 0 };
  await db.collection('sites').updateMany({ inspectorIds: owner }, { $set: { lastInspection: null } });

  json(res, 200, { inspections: deletedInspections.deletedCount, photos: deletedPhotos.deletedCount });
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const action = Array.isArray(req.query.action) ? req.query.action[0] : req.query.action;
  if (action === 'seed') return seed(req, res);
  if (action === 'demo-data') return demoData(req, res);
  if (action === 'reset-demo') return resetDemo(req, res);
  fail(res, 404, 'unknown_action', 'Use /api/dev/seed, /api/dev/demo-data or /api/dev/reset-demo.');
}
