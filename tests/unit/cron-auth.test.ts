import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isAuthorizedCron, isAuthorizedGatewayCall, safeEqual } from '@/lib/cron-auth';
import { checkBasicAuth } from '@/lib/basic-auth';

const req = (headers: Record<string, string> = {}) => new Request('https://inspectagents.com/api/cron/x/', { headers });

describe('cron auth fails closed (Review Focus 5)', () => {
  it('rejects every request when the secret is unset or empty', () => {
    assert.equal(isAuthorizedCron(req({ authorization: 'Bearer anything' }), undefined), false);
    assert.equal(isAuthorizedCron(req({ authorization: 'Bearer ' }), ''), false);
    assert.equal(isAuthorizedCron(req(), ''), false);
  });
  it('rejects a missing, empty or wrong bearer token', () => {
    assert.equal(isAuthorizedCron(req(), 's3cret'), false);
    assert.equal(isAuthorizedCron(req({ authorization: 'Bearer ' }), 's3cret'), false);
    assert.equal(isAuthorizedCron(req({ authorization: 'Bearer s3cre' }), 's3cret'), false);
    assert.equal(isAuthorizedCron(req({ authorization: 's3cret' }), 's3cret'), false);
  });
  it('accepts the right bearer token', () => {
    assert.equal(isAuthorizedCron(req({ authorization: 'Bearer s3cret' }), 's3cret'), true);
  });
  it('gateway calls need the X-InspectAgents-Secret header, failing closed', () => {
    assert.equal(isAuthorizedGatewayCall(req({ 'x-inspectagents-secret': 'g' }), undefined), false);
    assert.equal(isAuthorizedGatewayCall(req({ 'x-inspectagents-secret': 'nope' }), 'g'), false);
    assert.equal(isAuthorizedGatewayCall(req({ 'x-inspectagents-secret': 'g' }), 'g'), true);
  });
  it('safeEqual handles different lengths', () => {
    assert.equal(safeEqual('a', 'ab'), false);
    assert.equal(safeEqual('ab', 'ab'), true);
  });
});

describe('basic auth for /admin/', () => {
  const basic = (user: string, pass: string) => ({ authorization: `Basic ${Buffer.from(`${user}:${pass}`).toString('base64')}` });
  it('is disabled when ADMIN_PASSWORD is unset or empty', () => {
    assert.equal(checkBasicAuth(req(basic('admin', 'x')), undefined), 'disabled');
    assert.equal(checkBasicAuth(req(basic('admin', '')), ''), 'disabled');
  });
  it('denies a missing header, a wrong password or garbage', () => {
    assert.equal(checkBasicAuth(req(), 'pw'), 'denied');
    assert.equal(checkBasicAuth(req(basic('admin', 'wrong')), 'pw'), 'denied');
    assert.equal(checkBasicAuth(req({ authorization: 'Basic !!!' }), 'pw'), 'denied');
    assert.equal(checkBasicAuth(req({ authorization: 'Bearer pw' }), 'pw'), 'denied');
  });
  it('accepts any user name with the right password', () => {
    assert.equal(checkBasicAuth(req(basic('leon', 'pw')), 'pw'), 'ok');
  });
});
