/**
 * Offline consistency checks (no server needed):
 *   node --test tests/site-checks.test.mjs
 *
 * - every page.tsx under src/app is listed in src/lib/site-routes.ts, so its
 *   Markdown twin (/<page>.md) does not answer 404
 * - every agent-skills index digest matches the served file's bytes
 * - ard.json and ai-catalog.json list the same entries
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

function findPages(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      if (name === 'api') continue;
      out.push(...findPages(full));
    } else if (name === 'page.tsx') {
      out.push(full);
    }
  }
  return out;
}

describe('site routes', () => {
  it('every app page is listed in src/lib/site-routes.ts', () => {
    const src = readFileSync(join(ROOT, 'src/lib/site-routes.ts'), 'utf8');
    const listed = new Set([...src.matchAll(/'(\/[a-z0-9/-]*|)'/g)].map((m) => m[1]));
    const appDir = join(ROOT, 'src/app');
    for (const file of findPages(appDir)) {
      const route = '/' + relative(appDir, file).split(sep).slice(0, -1).join('/');
      const normalized = route === '/' ? '' : route;
      if (normalized.includes('[')) continue; // dynamic: failures come from the data file
      assert.ok(listed.has(normalized), `${normalized || '/'} is missing from src/lib/site-routes.ts`);
    }
  });
});

describe('agent skills index', () => {
  it('each digest is the sha256 of the served file', () => {
    const index = JSON.parse(readFileSync(join(ROOT, 'public/.well-known/agent-skills/index.json'), 'utf8'));
    assert.equal(index.$schema, 'https://schemas.agentskills.io/discovery/0.2.0/schema.json');
    for (const skill of index.skills) {
      assert.equal(skill.type, 'skill-md');
      const path = new URL(skill.url).pathname;
      const bytes = readFileSync(join(ROOT, 'public', path));
      const digest = 'sha256:' + createHash('sha256').update(bytes).digest('hex');
      assert.equal(skill.digest, digest, `${skill.name}: digest is stale, recompute it from ${path}`);
    }
  });
});

describe('ARD catalog', () => {
  it('ard.json and ai-catalog.json list the same entries', () => {
    const ard = JSON.parse(readFileSync(join(ROOT, 'public/.well-known/ard.json'), 'utf8'));
    const cat = JSON.parse(readFileSync(join(ROOT, 'public/.well-known/ai-catalog.json'), 'utf8'));
    assert.equal(cat.specVersion, '1.0');
    assert.deepEqual(
      ard.entries.map((e) => e.identifier),
      cat.entries.map((e) => e.identifier)
    );
    for (const e of ard.entries) {
      assert.match(e.identifier, /^urn:air:inspectagents\.com:/);
      assert.ok(e.displayName && e.type && e.url, `${e.identifier} needs displayName, type and url`);
    }
  });
});
