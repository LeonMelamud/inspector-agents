'use client';

import { useState } from 'react';
import Link from 'next/link';
import { track } from '@vercel/analytics';
import {
  EXPOSURE_QUESTIONS,
  matchIncidents,
  scoreExposure,
  type ExposureAnswers,
  type IncidentCandidate,
} from '@/lib/exposure';
import { ExposureGauge } from '@/components/exposure/ExposureGauge';
import { BookCallButton } from '@/components/BookCallButton';

type Answers = Partial<Record<keyof ExposureAnswers, string>>;
type ReportState = 'closed' | 'open' | 'sending' | 'sent' | 'error';

const SEVERITY_DOT: Record<string, string> = {
  Critical: 'bg-signal-500',
  High: 'bg-[#fb7a3c]',
  Medium: 'bg-warn-500',
  Low: 'bg-console-400',
};

export function ExposureCheck({ pool, location = 'home' }: { pool: IncidentCandidate[]; location?: string }) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [report, setReport] = useState<ReportState>('closed');
  const [reportMsg, setReportMsg] = useState('');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');

  const done = step >= EXPOSURE_QUESTIONS.length;
  const full = done ? (answers as ExposureAnswers) : null;
  const result = full ? scoreExposure(full) : null;
  const incidents = full ? matchIncidents(full, pool) : [];

  function choose(id: keyof ExposureAnswers, value: string) {
    if (step === 0) track('exposure_start', { location });
    const next = { ...answers, [id]: value };
    setAnswers(next);
    if (step === EXPOSURE_QUESTIONS.length - 1) {
      const r = scoreExposure(next as ExposureAnswers);
      track('exposure_complete', { location, level: r.level, score: r.score });
    }
    setStep(step + 1);
  }

  function restart() {
    setAnswers({});
    setStep(0);
    setReport('closed');
    setReportMsg('');
  }

  async function sendReport(e: React.FormEvent) {
    e.preventDefault();
    setReport('sending');
    try {
      const res = await fetch('/api/exposure-report/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, name, answers }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setReport('error');
        setReportMsg(data.error || 'Something went wrong. Please try again.');
        return;
      }
      track('report_request', { location, level: result?.level ?? '' });
      setReport('sent');
      setReportMsg(data.message || 'Sent. Check your inbox.');
    } catch {
      setReport('error');
      setReportMsg('Network error. Please try again.');
    }
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-console-700 bg-console-900/90 p-5 shadow-2xl shadow-black/40 backdrop-blur md:p-7">
      <div className="mb-5 flex items-center justify-between gap-4 font-mono text-[11px] uppercase tracking-[0.18em] text-console-400">
        <span>Agent exposure check</span>
        <span>{done ? 'result' : `${step + 1} / ${EXPOSURE_QUESTIONS.length}`}</span>
      </div>
      <div className="mb-6 flex gap-1.5" aria-hidden="true">
        {EXPOSURE_QUESTIONS.map((q, i) => (
          <span key={q.id} className={`h-1 flex-1 rounded-full ${i < step ? 'bg-warn-500' : 'bg-console-700'}`} />
        ))}
      </div>

      {!done && (
        <div key={step} className="animate-fadeIn">
          <h2 className="mb-4 text-xl font-semibold text-console-50 md:text-2xl">{EXPOSURE_QUESTIONS[step].question}</h2>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {EXPOSURE_QUESTIONS[step].options.map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() => choose(EXPOSURE_QUESTIONS[step].id, o.value)}
                className={`min-h-[56px] rounded-xl border px-4 py-3 text-left text-[15px] font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-warn-400 ${
                  answers[EXPOSURE_QUESTIONS[step].id] === o.value
                    ? 'border-warn-500 bg-warn-500/10 text-console-50'
                    : 'border-console-700 bg-console-850 text-console-200 hover:border-console-600 hover:bg-console-800'
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between text-sm text-console-400">
            {step > 0 ? (
              <button type="button" onClick={() => setStep(step - 1)} className="hover:text-console-50">
                ← Back
              </button>
            ) : (
              <span>No email needed. Result on screen.</span>
            )}
          </div>
        </div>
      )}

      {done && result && (
        <div className="animate-fadeIn" aria-live="polite">
          <div className="grid items-center gap-6 md:grid-cols-[minmax(0,240px)_1fr]">
            <ExposureGauge level={result.level} score={result.score} max={result.max} />
            <ul className="space-y-2">
              {result.drivers.map((d) => (
                <li key={d} className="flex gap-2 text-sm text-console-200">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-signal-500" aria-hidden="true" />
                  {d}
                </li>
              ))}
              {result.drivers.length === 0 && (
                <li className="text-sm text-console-200">Tight setup. The next risk is the day it gets more power.</li>
              )}
            </ul>
          </div>

          <h2 className="mt-7 mb-3 font-mono text-[11px] uppercase tracking-[0.18em] text-console-400">
            It already happened to them
          </h2>
          <div className="grid gap-2.5 md:grid-cols-3">
            {incidents.map((i) => (
              <Link
                key={i.id}
                href={`/failures/${i.id}/`}
                className="group rounded-xl border border-console-700 bg-console-850 p-3.5 transition-colors hover:border-console-600"
              >
                <span className="mb-1.5 flex items-center gap-1.5 font-mono text-[11px] text-console-400">
                  <span className={`h-1.5 w-1.5 rounded-full ${SEVERITY_DOT[i.severity]}`} aria-hidden="true" />
                  {i.company} · {i.year}
                </span>
                <span className="line-clamp-3 text-sm text-console-200 group-hover:text-console-50">{i.tldr}</span>
              </Link>
            ))}
          </div>

          <div className="mt-7 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
            <BookCallButton location={`exposure-${location}-${result.level}`} />
            {report === 'closed' && (
              <button
                type="button"
                onClick={() => setReport('open')}
                className="rounded-lg border border-console-600 px-4 py-3 text-sm font-medium text-console-200 hover:border-console-400 hover:text-console-50"
              >
                Email me this report
              </button>
            )}
          </div>

          {(report === 'open' || report === 'sending' || report === 'error') && (
            <form onSubmit={sendReport} className="mt-4 grid gap-2.5 sm:grid-cols-[1fr_1fr_auto]">
              <label className="sr-only" htmlFor="exposure-email">Work email</label>
              <input
                id="exposure-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Work email"
                className="rounded-lg border border-console-600 bg-console-950 px-3 py-2.5 text-sm text-console-50 placeholder:text-console-400"
              />
              <label className="sr-only" htmlFor="exposure-name">Name (optional)</label>
              <input
                id="exposure-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Name (optional)"
                className="rounded-lg border border-console-600 bg-console-950 px-3 py-2.5 text-sm text-console-50 placeholder:text-console-400"
              />
              <button
                type="submit"
                disabled={report === 'sending'}
                className="rounded-lg bg-console-50 px-4 py-2.5 text-sm font-semibold text-console-950 hover:bg-white disabled:opacity-60"
              >
                {report === 'sending' ? 'Sending…' : 'Send'}
              </button>
              {report === 'error' && <p className="text-sm text-signal-400 sm:col-span-3">{reportMsg}</p>}
            </form>
          )}
          {report === 'sent' && <p className="mt-4 text-sm text-safe-400">{reportMsg}</p>}

          <button type="button" onClick={restart} className="mt-5 text-sm text-console-400 hover:text-console-50">
            ↺ Start over
          </button>
        </div>
      )}
    </div>
  );
}
