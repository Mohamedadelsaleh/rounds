#!/usr/bin/env node
/**
 * Fails when the api directory has more serverless functions than the free plan allows.
 *
 * This exists because the failure is silent: the build goes green, the deploy fails afterwards,
 * and production keeps serving the previous deployment. Files and folders whose names start with
 * an underscore are not functions (api/_lib, api/_routes), which is where the real code lives.
 */
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const LIMIT = 12;
const API = 'api';

function count(dir) {
  let total = 0;
  for (const entry of readdirSync(dir)) {
    if (entry.startsWith('_') || entry.startsWith('.')) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) total += count(full);
    else if (entry.endsWith('.ts') || entry.endsWith('.js')) total += 1;
  }
  return total;
}

const total = count(API);
const names = [];
(function list(dir, prefix = '') {
  for (const entry of readdirSync(dir)) {
    if (entry.startsWith('_') || entry.startsWith('.')) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) list(full, `${prefix}${entry}/`);
    else if (entry.endsWith('.ts') || entry.endsWith('.js')) names.push(`${prefix}${entry}`);
  }
})(API);

console.log(`api functions: ${total} of ${LIMIT}`);
for (const name of names) console.log(`  ${name}`);

if (total > LIMIT) {
  console.error(`\nToo many serverless functions: ${total} > ${LIMIT}.`);
  console.error('Vercel Hobby allows 12 per deployment. The build will pass and the deploy will fail.');
  console.error('Consolidate routes into an existing catch-all group instead of adding a file.');
  process.exit(1);
}
