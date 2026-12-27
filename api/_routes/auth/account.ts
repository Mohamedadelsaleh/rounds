import { verify as argonVerify } from '@node-rs/argon2';
import type { VercelRequest, VercelResponse } from '@vercel/node';

import { getDb } from '../../_lib/db';
import { requireUser } from '../../_lib/guard';
import { fail, json, readJson, requireMethod } from '../../_lib/http';

type Body = { password?: string };

/**
 * DELETE /api/auth/account - the signed-in person removes their own account.
 *
 * There is no id in the request. The account is the one the token belongs to, so it is not
 * possible to ask for someone else's: the only account this route can reach is the caller's.
 *
 * The password is required even though the token already proves the session. A stray tap cannot
 * send it, and neither can a request made by anything holding a stolen token.
 *
 * What goes: the account, its refresh tokens, its inspections and their photos, and every site
 * that belongs only to it. What stays: a site shared with other inspectors, which keeps the site
 * and simply drops this inspector from it, and the checklists, which belong to nobody.
 */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!requireMethod(req, res, 'DELETE')) return;

  const userId = await requireUser(req, res);
  if (!userId) return;

  const body = await readJson<Body>(req);
  if (!body?.password) {
    fail(res, 400, 'password_required', 'Type your password to delete the account.');
    return;
  }

  const db = await getDb();
  const users = db.collection('users');
  const user = await users.findOne({ _id: userId });
  if (!user) {
    fail(res, 404, 'account_not_found', 'That account no longer exists.');
    return;
  }

  const ok = await argonVerify(user.passwordHash as string, body.password).catch(() => false);
  if (!ok) {
    fail(res, 401, 'invalid_credentials', 'That password does not match this account.');
    return;
  }

  const inspections = await db.collection('inspections').find({ inspectorId: userId }).toArray();
  const photoIds = inspections
    .flatMap((inspection) => (inspection.responses ?? []) as { photoUrls?: string[] }[])
    .flatMap((response) => response.photoUrls ?? [])
    .map((url) => url.split('/').pop() ?? '')
    .filter(Boolean);

  const deletedInspections = await db.collection('inspections').deleteMany({ inspectorId: userId });
  const deletedPhotos = await db.collection('photos').deleteMany({ inspectorId: userId });

  // A site only this inspector could see goes with them; a shared one keeps the others.
  const ownSites = await db.collection('sites').find({ inspectorIds: userId }).toArray();
  let deletedSites = 0;
  for (const site of ownSites) {
    const others = ((site.inspectorIds ?? []) as unknown[]).filter((id) => String(id) !== String(userId));
    if (others.length === 0) {
      await db.collection('sites').deleteOne({ _id: site._id });
      deletedSites += 1;
    } else {
      await db.collection('sites').updateOne({ _id: site._id }, { $set: { inspectorIds: others } });
    }
  }

  await db.collection('refreshTokens').deleteMany({ userId });
  await users.deleteOne({ _id: userId });

  json(res, 200, {
    ok: true,
    deleted: {
      account: true,
      sites: deletedSites,
      inspections: deletedInspections.deletedCount,
      photos: deletedPhotos.deletedCount,
    },
  });
}
