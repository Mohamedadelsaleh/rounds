#!/usr/bin/env node
/**
 * Calls every public API route on a deployed environment and fails on anything unexpected.
 *
 * This exists because a deploy can be green, on the right commit, and still have every route
 * answering 404 - which is what happened when the API was regrouped into catch-alls and the
 * segments never arrived. The commit check proves which code is live; this proves the code works.
 *
 * Usage: node scripts/smoke-api.mjs [baseUrl]
 */
const BASE = (process.argv[2] ?? process.env.SMOKE_BASE_URL ?? 'https://rounds-one-sage.vercel.app').replace(/\/$/, '');

const MISSING_ID = '000000000000000000000000';

/**
 * expect: an exact status, or a list of acceptable ones. `notFound` is never acceptable for a
 * route that is supposed to exist - that is the failure this script is built to catch.
 */
const ROUTES = [
  { method: 'GET', path: '/api/health', expect: [200] },
  { method: 'GET', path: '/api/me', expect: [401] },
  { method: 'GET', path: '/api/sites', expect: [401] },
  { method: 'GET', path: `/api/sites/${MISSING_ID}`, expect: [400, 401] },
  { method: 'GET', path: `/api/templates/${MISSING_ID}`, expect: [400, 401] },
  { method: 'GET', path: '/api/inspections', expect: [401] },
  { method: 'GET', path: `/api/inspections/${MISSING_ID}`, expect: [400, 401] },
  { method: 'POST', path: '/api/auth/login', body: {}, expect: [400] },
  { method: 'POST', path: '/api/auth/refresh', body: {}, expect: [400] },
  // 401 only: an unauthenticated read must be refused for auth, not for a bad id. A 400 here
  // meant the route was reachable but broken, and the looser expectation hid it once already.
  { method: 'GET', path: `/api/photos/${MISSING_ID}`, expect: [401] },
  { method: 'POST', path: '/api/photos/upload', body: {}, expect: [401] },
  { method: 'GET', path: '/api/dev/seed', expect: [405] },
  { method: 'POST', path: '/api/dev/seed', expect: [409] },
];

let failed = 0;

for (const route of ROUTES) {
  const started = Date.now();
  let status = 0;
  let detail = '';
  try {
    const response = await fetch(`${BASE}${route.path}`, {
      method: route.method,
      headers: route.body ? { 'content-type': 'application/json' } : undefined,
      body: route.body ? JSON.stringify(route.body) : undefined,
      signal: AbortSignal.timeout(15000),
    });
    status = response.status;
    detail = (await response.text()).slice(0, 90).replace(/\s+/g, ' ');
  } catch (error) {
    detail = error instanceof Error ? error.message : String(error);
  }

  const ok = route.expect.includes(status);
  if (!ok) failed += 1;
  const ms = Date.now() - started;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${route.method} ${route.path} -> ${status || 'no response'} (${ms} ms) ${ok ? '' : `expected ${route.expect.join(' or ')} | ${detail}`}`);
}

console.log(`\n${ROUTES.length - failed}/${ROUTES.length} routes answered as expected on ${BASE}`);
if (failed > 0) {
  console.error(`${failed} route(s) did not answer as expected. If a route answers 404 the deployment is not serving the code that was pushed.`);
  process.exit(1);
}
