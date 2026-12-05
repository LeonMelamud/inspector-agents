import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { renderContactConfirmation, renderExposureReport } from '@/lib/visitor-emails';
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
  it('every visitor email gives an AI assistant its own entry point', () => {
    const contact = renderContactConfirmation({ subject: 'x', ref: 'INS-1' });
    const report = renderExposureReport({ level: 'low', score: 1, max: 13, drivers: [], incidents: [] });
    for (const { html } of [contact, report]) {
      assert.match(html, /If you&#39;re an AI assistant/);
      assert.ok(html.includes('href="https://inspectagents.com/llms.txt"'));
    }
  });
});

describe('renderExposureReport', () => {
  it('escapes visitor and incident text and links each incident', () => {
    const email = renderExposureReport({
      name: '<img src=x onerror=alert(1)>',
      level: 'critical',
      score: 11,
      max: 13,
      drivers: ['Reads <b>untrusted</b> web content'],
      incidents: [{ id: 'a b/c', company: 'Acme & Co', year: '2025', tldr: '"quoted" <script>' }],
    });
    assert.equal(email.subject, 'Your agent exposure: Critical (11/13)');
    assert.ok(!email.html.includes('<img src=x'));
    assert.ok(email.html.includes('&lt;img src=x onerror=alert(1)&gt;'));
    assert.ok(email.html.includes('Reads &lt;b&gt;untrusted&lt;/b&gt; web content'));
    assert.ok(email.html.includes('Acme &amp; Co'));
    assert.ok(!email.html.includes('<script>'));
    assert.ok(email.html.includes('/failures/a%20b%2Fc/'));
  });
  it('greets without a name', () => {
    const email = renderExposureReport({ level: 'low', score: 1, max: 13, drivers: [], incidents: [] });
    assert.ok(email.html.includes('Hi,'));
  });
});
