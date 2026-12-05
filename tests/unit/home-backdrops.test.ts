import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import path from 'node:path';
import { HOME_BACKDROPS } from '@/lib/home-backdrops';

const MAX_BYTES = 300 * 1024;

describe('home page section backgrounds', () => {
  it('gives each home section its own image', () => {
    const sections = Object.keys(HOME_BACKDROPS);
    assert.deepEqual(sections.sort(), ['cta', 'hero', 'proof', 'services']);
    const files = new Set(Object.values(HOME_BACKDROPS).map((b) => b.src));
    assert.equal(files.size, sections.length, 'every section uses a different image');
  });

  it('serves small WebP files that exist in public/', () => {
    for (const [section, b] of Object.entries(HOME_BACKDROPS)) {
      assert.match(b.src, /^\/images\/bg\/[a-z-]+\.webp$/, `${section}: WebP under /images/bg/`);
      const size = statSync(path.join(process.cwd(), 'public', b.src)).size;
      assert.ok(size < MAX_BYTES, `${section}: ${size} bytes is over ${MAX_BYTES}`);
    }
  });
});
