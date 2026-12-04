import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { plainText } from '@/lib/sanitize';

describe('plainText', () => {
  it('keeps the text as typed: no entity encoding', () => {
    assert.equal(plainText('Tom & Jerry <script> "quotes"', 100), 'Tom & Jerry <script> "quotes"');
  });
  it('keeps newlines and tabs, drops other control characters and null bytes', () => {
    assert.equal(plainText('a\nb\tc\u0000d\u0007e', 100), 'a\nb\tcde');
  });
  it('trims and caps at max characters', () => {
    const long = 'x'.repeat(6000);
    assert.equal(plainText(`  ${long}  `, 5000).length, 5000);
  });
  it('returns an empty string for anything that is not a string', () => {
    for (const v of [undefined, null, 42, {}, ['a'], true]) assert.equal(plainText(v, 10), '');
  });
});
