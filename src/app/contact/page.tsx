'use client';

import { useEffect, useState } from 'react';
import { SERVICES } from '@/lib/services';
import Link from 'next/link';

type FormStatus = 'idle' | 'submitting' | 'success' | 'error';

export default function ContactPage() {
  const [form, setForm] = useState({
    name: '',
    email: '',
    subject: '',
    message: '',
  });
  const [status, setStatus] = useState<FormStatus>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [refNumber, setRefNumber] = useState('');

  // /contact/?topic=call is the "Book a call" fallback until a booking page is configured.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('topic') === 'call') {
      // One-time read of the URL after hydration; the page is static, so it cannot be a prop.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setForm((p) => (p.subject ? p : { ...p, subject: 'Book a 20-min agent-security call' }));
    }
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus('submitting');
    setErrorMsg('');

    try {
      const res = await fetch('/api/contact/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });

      const data = await res.json();

      if (!res.ok) {
        setStatus('error');
        setErrorMsg(data.error || 'Something went wrong. Please try again.');
        return;
      }

      setStatus('success');
      setRefNumber(data.refNumber || '');
      setForm({ name: '', email: '', subject: '', message: '' });
    } catch {
      setStatus('error');
      setErrorMsg('Network error. Please check your connection and try again.');
    }
  }

  return (
    <main className="min-h-screen bg-console-950">
      {/* Hero */}
      <section className="bg-linear-to-b from-console-900 to-console-850 py-16 md:py-20">
        <div className="container mx-auto px-4">
          <div className="max-w-3xl mx-auto text-center">
            <h1 className="text-4xl md:text-5xl font-bold text-console-50 mb-6 leading-tight md:leading-(--text-5xl--line-height)">
              Request a Service
            </h1>
            <p className="text-xl text-console-200 leading-relaxed mb-4">
              Need help testing your AI agent before launch, or want a safety review
              of an agent already in production?
            </p>
            <p className="text-lg text-console-200 leading-relaxed">
              Tell us about your project below and we'll get back to you within
              two business days.
            </p>
          </div>
        </div>
      </section>

      {/* Form + sidebar */}
      <section className="pb-20">
        <div className="container mx-auto px-4">
          <div className="max-w-5xl mx-auto grid md:grid-cols-3 gap-10">
            {/* Form */}
            <div className="md:col-span-2">
              <div className="bg-console-900 rounded-xl shadow-lg p-8 md:p-10">
                <h2 className="text-2xl font-bold text-console-50 mb-6">
                  Leave a Service Request
                </h2>

                {status === 'success' ? (
                  <div className="bg-safe-500/10 border border-safe-500/30 rounded-lg p-6 text-center">
                    <div className="text-4xl mb-3">✅</div>
                    <h3 className="text-xl font-bold text-safe-400 mb-2">Request Received!</h3>
                    {refNumber && (
                      <div className="bg-console-900 border border-safe-500/30 rounded-lg px-4 py-3 mb-4 inline-block">
                        <p className="text-xs text-console-400 uppercase tracking-wider mb-1">Your Reference Number</p>
                        <p className="text-xl font-mono font-bold text-safe-400">{refNumber}</p>
                      </div>
                    )}
                    <p className="text-safe-400 mb-4">
                      Thanks for reaching out. We&apos;ll review your request and get back to
                      you within 24 hours. A confirmation email has been sent to your inbox.
                    </p>
                    <button
                      type="button"
                      onClick={() => setStatus('idle')}
                      className="text-safe-400 hover:text-console-200 font-semibold"
                    >
                      Send another request
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-5">
                    {status === 'error' && (
                      <div className="bg-signal-500/10 border border-signal-500/30 rounded-lg p-4 text-signal-400 text-sm">
                        {errorMsg}
                      </div>
                    )}

                    <div className="grid sm:grid-cols-2 gap-5">
                      <div>
                        <label htmlFor="name" className="block text-sm font-medium text-console-200 mb-1.5">
                          Your Name
                        </label>
                        <input
                          id="name"
                          type="text"
                          value={form.name}
                          onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                          placeholder="Jane Smith"
                          className="w-full rounded-lg border border-console-600 px-4 py-2.5 text-console-50 placeholder:text-console-400 focus:border-safe-500 focus:ring-2 focus:ring-console-600 transition-colors"
                        />
                      </div>

                      <div>
                        <label htmlFor="email" className="block text-sm font-medium text-console-200 mb-1.5">
                          Work Email <span className="text-signal-400">*</span>
                        </label>
                        <input
                          id="email"
                          type="email"
                          required
                          value={form.email}
                          onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                          placeholder="jane@company.com"
                          className="w-full rounded-lg border border-console-600 px-4 py-2.5 text-console-50 placeholder:text-console-400 focus:border-safe-500 focus:ring-2 focus:ring-console-600 transition-colors"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="subject" className="block text-sm font-medium text-console-200 mb-1.5">
                        What do you need help with?
                      </label>
                      <select
                        id="subject"
                        value={form.subject}
                        onChange={(e) => setForm((p) => ({ ...p, subject: e.target.value }))}
                        className="w-full rounded-lg border border-console-600 px-4 py-2.5 text-console-50 focus:border-safe-500 focus:ring-2 focus:ring-console-600 transition-colors"
                      >
                        <option value="">Select a topic...</option>
                        <option value="Book a 20-min agent-security call">Book a 20-min agent-security call</option>
                        {SERVICES.map((s) => (
                          <option key={s.slug} value={s.title}>
                            {s.title}
                          </option>
                        ))}
                        <option value="Other">Other</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="message" className="block text-sm font-medium text-console-200 mb-1.5">
                        Tell us about your project <span className="text-signal-400">*</span>
                      </label>
                      <textarea
                        id="message"
                        required
                        rows={5}
                        minLength={10}
                        value={form.message}
                        onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))}
                        placeholder="Describe your AI agent setup, what you're worried about, and how we can help..."
                        className="w-full rounded-lg border border-console-600 px-4 py-2.5 text-console-50 placeholder:text-console-400 focus:border-safe-500 focus:ring-2 focus:ring-console-600 transition-colors resize-y"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={status === 'submitting'}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-lg bg-teal-600 px-8 py-3 text-white font-semibold hover:bg-teal-600 disabled:opacity-60 disabled:cursor-not-allowed transition-colors shadow-lg hover:shadow-xl"
                    >
                      {status === 'submitting' ? (
                        <>
                          <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                          </svg>
                          Sending…
                        </>
                      ) : (
                        'Submit Service Request'
                      )}
                    </button>
                  </form>
                )}
              </div>
            </div>

            {/* Sidebar */}
            <div className="space-y-6">
              {/* Direct contact */}
              <div className="bg-console-900 rounded-xl shadow-lg p-6">
                <h3 className="text-lg font-bold text-console-50 mb-4">Direct Contact</h3>
                <div className="space-y-4 text-sm">
                  <div className="flex items-start gap-3">
                    <span className="text-lg">📧</span>
                    <div>
                      <div className="font-medium text-console-200">Email</div>
                      <a
                        href="mailto:hello@inspectagents.com"
                        className="text-safe-400 hover:text-console-200 break-all"
                      >
                        hello@inspectagents.com
                      </a>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="text-lg">💼</span>
                    <div>
                      <div className="font-medium text-console-200">LinkedIn</div>
                      <a
                        href="https://www.linkedin.com/in/leon-melamud"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-safe-400 hover:text-console-200"
                      >
                        Leon Melamud
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              {/* What to expect */}
              <div className="bg-console-900 rounded-xl shadow-lg p-6">
                <h3 className="text-lg font-bold text-console-50 mb-4">What to Expect</h3>
                <ol className="space-y-3 text-sm text-console-200">
                  <li className="flex items-start gap-3">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-console-850 text-console-200 text-xs font-bold">1</span>
                    <span>We acknowledge your request within 24 hours</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-console-850 text-console-200 text-xs font-bold">2</span>
                    <span>We schedule a 15-min discovery call when capacity opens</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-console-850 text-console-200 text-xs font-bold">3</span>
                    <span>You get a tailored proposal with a clear scope & timeline</span>
                  </li>
                </ol>
              </div>

              {/* Free resources */}
              <div className="bg-console-850 rounded-xl p-6 border border-console-700">
                <h3 className="text-lg font-bold text-console-50 mb-3">Can't Wait?</h3>
                <p className="text-sm text-console-200 mb-4">
                  Start assessing your AI risk right now — for free.
                </p>
                <div className="space-y-2">
                  <Link
                    href="/quiz"
                    className="block w-full rounded-lg bg-teal-600 px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-teal-600 transition-colors"
                  >
                    Run the Exposure Check
                  </Link>
                  <Link
                    href="/checklist"
                    className="block w-full rounded-lg border border-console-600 px-4 py-2.5 text-center text-sm font-semibold text-console-200 hover:bg-console-850 transition-colors"
                  >
                    Download the Checklist
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
