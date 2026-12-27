import { hash as argonHash } from '@node-rs/argon2';
import { randomBytes } from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';

import { getDb } from '../../_lib/db';
import { fail, json, requireMethod } from '../../_lib/http';

/**
 * /api/dev/seed and /api/dev/demo-data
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

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const action = Array.isArray(req.query.action) ? req.query.action[0] : req.query.action;
  if (action === 'seed') return seed(req, res);
  if (action === 'demo-data') return demoData(req, res);
  fail(res, 404, 'unknown_action', 'Use /api/dev/seed or /api/dev/demo-data.');
}
