import { ExposureCheck } from '@/components/exposure/ExposureCheck';
import { INCIDENT_POOL } from '@/lib/exposure-data';

export default function QuizPage() {
  return (
    <main className="min-h-screen bg-console-950 text-console-50">
      <section className="container mx-auto max-w-3xl px-4 py-12 md:py-16">
        <p className="mb-3 font-mono text-xs uppercase tracking-[0.2em] text-warn-400">Agent exposure check</p>
        <h1 className="text-3xl font-bold tracking-tight md:text-4xl">How exposed is your AI agent?</h1>
        <p className="mt-3 text-console-200">Five questions. A score, what drives it, and the real incidents it resembles.</p>
        <div className="mt-8">
          <ExposureCheck pool={INCIDENT_POOL} location="quiz" />
        </div>
      </section>
    </main>
  );
}
