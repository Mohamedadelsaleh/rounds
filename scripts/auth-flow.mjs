#!/usr/bin/env node
/**
 * Proves the auth claims against a running deployment.
 *
 *   node scripts/auth-flow.mjs [baseUrl]
 *
 * Everything here is a real request to a real server. It creates accounts, signs them in, tries to
 * break the rules, and deletes what it made, so a run leaves the database as it found it - and the
 * deletion at the end is the delete-account feature doing its job, not a cleanup route.
 *
 * Exits non-zero on the first failed claim, so it can gate a deploy.
 */

const base = (process.argv[2] ?? process.env.ROUNDS_BASE_URL ?? 'https://rounds-one-sage.vercel.app').replace(/\/$/, '');

let failures = 0;
function check(name, ok, detail = '') {
  const line = `${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` | ${detail}` : ''}`;
  console.log(line);
  if (!ok) failures += 1;
}

async function call(path, { method = 'GET', body, token } = {}) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: response.status, text, json };
}

const stamp = Date.now();
const password = 'correct horse battery staple';
const accounts = {
  a: `auth-test-a-${stamp}@rounds.test`,
  b: `auth-test-b-${stamp}@rounds.test`,
  c: `auth-test-c-${stamp}@rounds.test`,
};

async function signIn(email, pass = password) {
  const result = await call('/api/auth/login', { method: 'POST', body: { email, password: pass, deviceId: 'auth-flow-test' } });
  return { status: result.status, token: result.json?.accessToken ?? null };
}

async function main() {
  console.log(`auth flow against ${base}\n`);

  // 1. A new address can register, and the answer says nothing about the database.
  const first = await call('/api/auth/register', { method: 'POST', body: { email: accounts.a, password, name: 'Auth Test A' } });
  check('register a fresh address -> 201', first.status === 201, `got ${first.status}`);

  // 2. The same address again: same status, byte-identical body. No enumeration.
  const second = await call('/api/auth/register', { method: 'POST', body: { email: accounts.a, password, name: 'Auth Test A' } });
  check('register a taken address -> 201', second.status === 201, `got ${second.status}`);
  check('the two answers are identical', first.text === second.text);

  // 3. The rules the route claims to enforce.
  const weak = await call('/api/auth/register', { method: 'POST', body: { email: `weak-${stamp}@rounds.test`, password: 'short' } });
  check('a short password -> 400 weak_password', weak.status === 400 && weak.json?.error?.code === 'weak_password', `got ${weak.status} ${weak.json?.error?.code ?? ''}`);
  const badEmail = await call('/api/auth/register', { method: 'POST', body: { email: 'not-an-email', password } });
  check('an address that is not one -> 400 invalid_email', badEmail.status === 400 && badEmail.json?.error?.code === 'invalid_email', `got ${badEmail.status}`);

  // 4. The account works: sign in, and it owns a starter site.
  const sessionA = await signIn(accounts.a);
  check('sign in with the new account -> 200 + token', sessionA.status === 200 && Boolean(sessionA.token), `got ${sessionA.status}`);
  const me = await call('/api/me', { token: sessionA.token });
  check('GET /api/me -> the same address', me.status === 200 && me.json?.email === accounts.a, `got ${me.status}`);
  const sitesA = await call('/api/sites', { token: sessionA.token });
  check('the new account sees its starter site', sitesA.status === 200 && sitesA.json?.count === 1, `count ${sitesA.json?.count}`);

  // 5. A second and third account, so deleting can be tried across accounts.
  await call('/api/auth/register', { method: 'POST', body: { email: accounts.b, password, name: 'Auth Test B' } });
  await call('/api/auth/register', { method: 'POST', body: { email: accounts.c, password, name: 'Auth Test C' } });
  const sessionB = await signIn(accounts.b);
  const sessionC = await signIn(accounts.c);
  check('two more accounts sign in', Boolean(sessionB.token) && Boolean(sessionC.token));

  // 6. Deleting needs the password. A wrong one changes nothing.
  const wrongPassword = await call('/api/auth/account', { method: 'DELETE', token: sessionB.token, body: { password: 'not the password' } });
  check("delete with someone else's password -> 401", wrongPassword.status === 401, `got ${wrongPassword.status}`);
  const stillB = await signIn(accounts.b);
  check('B still signs in after the refused delete', stillB.status === 200);

  // 7. The route cannot be pointed at another account. C's id in the body is ignored: the account
  //    that goes is the token's, and C survives with its own password.
  const cId = (await call('/api/me', { token: sessionC.token })).json?.id;
  const crossed = await call('/api/auth/account', { method: 'DELETE', token: sessionB.token, body: { password, id: cId, userId: cId } });
  check("delete with another account's id in the body -> 200 for the caller", crossed.status === 200, `got ${crossed.status}`);
  const bGone = await signIn(accounts.b);
  check('B is gone', bGone.status === 401, `got ${bGone.status}`);
  const cAlive = await signIn(accounts.c);
  check('C is untouched', cAlive.status === 200, `got ${cAlive.status}`);
  const sitesC = await call('/api/sites', { token: cAlive.token });
  check('C still owns its site', sitesC.status === 200 && sitesC.json?.count === 1, `count ${sitesC.json?.count}`);

  // 8. What the account takes with it: a submitted inspection and its photo.
  const site = (await call('/api/sites', { token: sessionA.token })).json?.sites?.[0];
  const detail = await call(`/api/sites/${site.id}`, { token: sessionA.token });
  const template = detail.json?.templates?.[0];
  const started = await call('/api/inspections', {
    method: 'POST',
    token: sessionA.token,
    body: { siteId: site.id, templateId: template.id, clientRef: `auth-flow-${stamp}` },
  });
  const inspectionId = started.json?.id;
  check('A can start an inspection on its site', started.status === 201, `got ${started.status}`);

  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64',
  );
  const upload = await call('/api/photos/upload', {
    method: 'POST',
    token: sessionA.token,
    body: { data: png.toString('base64'), contentType: 'image/png', width: 1, height: 1 },
  });
  const photoUrl = upload.json?.url;
  check('A can upload a photo', upload.status === 201, `got ${upload.status}`);

  const full = await call(`/api/inspections/${inspectionId}`, { token: sessionA.token });
  const items = (full.json?.sections ?? []).flatMap((section) => section.items);
  const responses = items.map((item) =>
    item.type === 'photo' ? { itemKey: item.key, photoUrls: [photoUrl] } : { itemKey: item.key, result: 'pass' },
  );
  await call(`/api/inspections/${inspectionId}`, { method: 'PATCH', token: sessionA.token, body: { responses } });
  const submitted = await call(`/api/inspections/${inspectionId}?action=submit`, { method: 'POST', token: sessionA.token });
  check('A can submit it', submitted.status === 200, `got ${submitted.status}`);

  // 9. Deleting A takes the site, the inspection and the photo with it.
  const deleted = await call('/api/auth/account', { method: 'DELETE', token: sessionA.token, body: { password } });
  check('A deletes its own account -> 200', deleted.status === 200, `got ${deleted.status}`);
  check(
    'the answer counts what went with it',
    deleted.json?.deleted?.sites >= 1 && deleted.json?.deleted?.inspections >= 1 && deleted.json?.deleted?.photos >= 1,
    JSON.stringify(deleted.json?.deleted ?? {}),
  );
  const aGone = await signIn(accounts.a);
  check('A can no longer sign in', aGone.status === 401, `got ${aGone.status}`);

  // 10. Leave nothing behind: C goes too, through the same feature.
  const cleanup = await call('/api/auth/account', { method: 'DELETE', token: cAlive.token, body: { password } });
  check('C deletes itself, leaving the database as it was found', cleanup.status === 200, `got ${cleanup.status}`);

  console.log(`\n${failures === 0 ? 'all auth claims hold' : `${failures} claim(s) failed`} on ${base}`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error('auth flow could not run:', error instanceof Error ? error.message : error);
  process.exit(1);
});
