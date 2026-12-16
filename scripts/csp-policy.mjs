#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCspPolicy } from '../src/lib/csp-policy.mjs';

export { buildCspPolicy } from '../src/lib/csp-policy.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function syncHeadersCsp(headersPath = path.join(ROOT, '_headers')) {
  const csp = buildCspPolicy();
  const line = `  Content-Security-Policy: ${csp}`;
  const raw = fs.readFileSync(headersPath, 'utf8');
  if (!/^ {2}Content-Security-Policy:/m.test(raw)) {
    throw new Error('_headers 中未找到 Content-Security-Policy 行');
  }
  const next = raw.replace(/^ {2}Content-Security-Policy:.*$/m, line);
  if (next !== raw) {
    fs.writeFileSync(headersPath, next, 'utf8');
  }
  return csp;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  syncHeadersCsp();
  console.log('✓ _headers CSP 已同步自 config/csp.json');
}
