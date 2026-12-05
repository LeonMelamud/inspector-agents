import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { requestPage } from '@/lib/lead-routes';

function withReferer(referer: string): Request {
  return new Request('https://inspectagents.com/api/contact/', { method: 'POST', headers: { referer } });
}

describe('requestPage: the form page from the Referer, own hosts only', () => {
  it('accepts the site, its subdomains and localhost', () => {
    assert.equal(requestPage(withReferer('https://inspectagents.com/contact/?topic=call')), '/contact/');
    assert.equal(requestPage(withReferer('https://www.inspectagents.com/services/')), '/services/');
    assert.equal(requestPage(withReferer('http://localhost:3000/quiz/')), '/quiz/');
  });
  it('rejects look-alike hosts and junk', () => {
    assert.equal(requestPage(withReferer('https://evil-inspectagents.com/x/')), null);
    assert.equal(requestPage(withReferer('https://inspectagents.com.evil.io/x/')), null);
    assert.equal(requestPage(withReferer('not a url')), null);
    assert.equal(requestPage(new Request('https://inspectagents.com/')), null);
  });
});
