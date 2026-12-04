import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { renderContactConfirmation, renderWelcome } from '@/lib/visitor-emails';
import { getBookingUrl, getAbsoluteBookingUrl } from '@/lib/booking';

describe('booking url', () => {
  afterEach(() => {
    delete process.env.NEXT_PUBLIC_BOOKING_URL;
  });
  it('falls back to the contact form preset to a call', () => {
    delete process.env.NEXT_PUBLIC_BOOKING_URL;
    assert.equal(getBookingUrl(), '/contact/?topic=call');
    assert.equal(getAbsoluteBookingUrl(), 'https://inspectagents.com/contact/?topic=call');
  });
  it('uses NEXT_PUBLIC_BOOKING_URL when it is an https URL', () => {
    process.env.NEXT_PUBLIC_BOOKING_URL = 'https://cal.example.com/leon/20min';
    assert.equal(getBookingUrl(), 'https://cal.example.com/leon/20min');
    assert.equal(getAbsoluteBookingUrl(), 'https://cal.example.com/leon/20min');
  });
  it('ignores a non-https value', () => {
    process.env.NEXT_PUBLIC_BOOKING_URL = 'javascript:alert(1)';
    assert.equal(getBookingUrl(), '/contact/?topic=call');
  });
});

describe('visitor emails', () => {
  it('contact confirmation escapes the name and carries the ref and booking link', () => {
    const { subject, html } = renderContactConfirmation({
      name: '<script>alert(1)</script>',
      subject: 'Agent <b>review</b>',
      ref: 'INS-ABC123-XYZ',
    });
    assert.match(subject, /INS-ABC123-XYZ/);
    assert.ok(!html.includes('<script>'));
    assert.ok(html.includes('&lt;script&gt;'));
    assert.ok(!html.includes('<b>review</b>'));
    assert.ok(html.includes('https://inspectagents.com/contact/?topic=call'));
  });

  for (const riskLevel of ['low', 'medium', 'high'] as const) {
    it(`welcome email renders for ${riskLevel} risk with the booking link`, async () => {
      const { subject, html } = await renderWelcome({ firstName: 'Ada', riskLevel, topPainPoints: ['hallucinations'] });
      assert.ok(subject.length > 5);
      assert.match(html, /Ada/);
      assert.ok(html.includes('https://inspectagents.com/contact/?topic=call'));
    });
  }
});
