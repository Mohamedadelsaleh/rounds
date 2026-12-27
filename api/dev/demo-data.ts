import type { VercelRequest, VercelResponse } from '@vercel/node';

import { getDb } from '../_lib/db';
import { fail, json, requireMethod } from '../_lib/http';

/**
 * POST /api/dev/demo-data
 *
 * Seeds sites and checklist templates for the demo account, once. It refuses as soon as any site
 * exists, so it can never overwrite real work.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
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
