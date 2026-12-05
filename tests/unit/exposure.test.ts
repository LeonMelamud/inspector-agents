import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  EXPOSURE_QUESTIONS,
  parseExposureAnswers,
  scoreExposure,
  type ExposureAnswers,
} from '@/lib/exposure';
import { failures } from '@/app/failures/data';
import { INCIDENT_POOL, matchRealIncidents as matchIncidents } from '@/lib/exposure-data';

const SAFE: ExposureAnswers = { actions: 'answer', data: 'public', oversight: 'approve', context: 'fixed', learning: 'no' };
const WORST: ExposureAnswers = { actions: 'spend', data: 'secrets', oversight: 'none', context: 'web', learning: 'auto' };

describe('exposure questions', () => {
  it('has five questions with the spec ids and option values', () => {
    assert.deepEqual(EXPOSURE_QUESTIONS.map((q) => q.id), ['actions', 'data', 'oversight', 'context', 'learning']);
    assert.deepEqual(EXPOSURE_QUESTIONS[0].options.map((o) => o.value), ['answer', 'read', 'write', 'spend']);
    for (const q of EXPOSURE_QUESTIONS) assert.ok(q.options.every((o) => o.label.length > 0));
  });
});

describe('scoreExposure', () => {
  it('all-safe answers are low, score 0', () => {
    const r = scoreExposure(SAFE);
    assert.deepEqual([r.level, r.score, r.max, r.trifecta], ['low', 0, 13, false]);
  });
  it('all-worst answers are critical, score 13', () => {
    const r = scoreExposure(WORST);
    assert.deepEqual([r.level, r.score, r.trifecta], ['critical', 13, true]);
    assert.ok(r.drivers.length >= 3);
  });
  it('bands: 0-3 low, 4-6 elevated, 7-9 high, 10+ critical', () => {
    // read 1 + personal 2 + spot 1 = 4
    assert.equal(scoreExposure({ ...SAFE, actions: 'read', data: 'personal', oversight: 'spot' }).level, 'elevated');
    // write 2 + personal 2 + spot 1 + rag 1 + reviewed 1 = 7
    assert.equal(
      scoreExposure({ actions: 'write', data: 'personal', oversight: 'spot', context: 'rag', learning: 'reviewed' }).level,
      'high',
    );
    assert.equal(scoreExposure({ ...SAFE, actions: 'read', learning: 'auto' }).level, 'low');
  });
  it('the lethal trifecta forces critical even with a moderate score', () => {
    // write 2 + personal 2 + approve 0 + web 3 + no 0 = 7
    const r = scoreExposure({ actions: 'write', data: 'personal', oversight: 'approve', context: 'web', learning: 'no' });
    assert.equal(r.score, 7);
    assert.equal(r.trifecta, true);
    assert.equal(r.level, 'critical');
  });
});

describe('parseExposureAnswers (Review Focus 4)', () => {
  it('accepts valid answers and drops unknown keys', () => {
    const r = parseExposureAnswers({ ...WORST, extra: 'x' });
    assert.deepEqual(r, { ok: true, answers: WORST });
  });
  for (const bad of [null, undefined, 'x', 42, [], { actions: 'fly' }, { ...SAFE, data: 3 }, { ...SAFE, learning: null }]) {
    it(`rejects ${JSON.stringify(bad)}`, () => {
      const r = parseExposureAnswers(bad);
      assert.equal(r.ok, false);
      assert.ok((r as { error: string }).error.length > 0);
    });
  }
});

describe('matchIncidents', () => {
  it('returns 3 unique real incidents, deterministically', () => {
    const a = matchIncidents(WORST);
    const b = matchIncidents(WORST);
    assert.equal(a.length, 3);
    assert.deepEqual(a.map((i) => i.id), b.map((i) => i.id));
    assert.equal(new Set(a.map((i) => i.id)).size, 3);
    for (const i of a) {
      const f = failures.find((x) => x.id === i.id);
      assert.ok(f, `unknown id ${i.id}`);
      assert.match(i.year, /^\d{4}$/);
      assert.ok(i.tldr.length > 0 && i.tldr.length <= 180);
      assert.ok(!i.company.includes('('));
    }
  });
  it('web context leads with a prompt-injection incident', () => {
    const [first] = matchIncidents({ ...SAFE, context: 'web' });
    assert.equal(failures.find((f) => f.id === first.id)?.category, 'Prompt Injection');
  });
  it('the pool is small and only holds real incidents', () => {
    assert.ok(INCIDENT_POOL.length <= 32);
    for (const c of INCIDENT_POOL) assert.ok(failures.some((f) => f.id === c.id));
  });
  it('safe answers still return 3 incidents', () => {
    assert.equal(matchIncidents(SAFE).length, 3);
  });
});
