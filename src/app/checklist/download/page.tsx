'use client';

import {
  CHECKLIST_SECTIONS,
  CHECKLIST_ITEM_COUNT,
  type Severity,
  type CheckItem,
} from '@/lib/mcp/data/checklist';

// ---------------------------------------------------------------------------
// UI-specific section styling (not in shared data module)
// ---------------------------------------------------------------------------

interface CheckSectionUI {
  title: string;
  count: number;
  subtitle: string;
  gradient: string;
  printBg: string;
  borderColor: string;
  subtitleColor: string;
  items: CheckItem[];
}

const SECTION_STYLES: Record<string, { gradient: string; printBg: string; borderColor: string; subtitleColor: string }> = {
  '1. Hallucination Detection': { gradient: 'from-red-600 to-red-700', printBg: 'print:bg-red-700', borderColor: 'border-red-600', subtitleColor: 'text-red-100' },
  '2. Prompt Injection Prevention': { gradient: 'from-orange-600 to-orange-700', printBg: 'print:bg-orange-700', borderColor: 'border-orange-600', subtitleColor: 'text-orange-100' },
  '3. Security & Privacy Checks': { gradient: 'from-purple-600 to-purple-700', printBg: 'print:bg-purple-700', borderColor: 'border-purple-600', subtitleColor: 'text-purple-100' },
  '4. Jailbreak Resistance': { gradient: 'from-rose-600 to-rose-700', printBg: 'print:bg-rose-700', borderColor: 'border-rose-600', subtitleColor: 'text-rose-100' },
  '5. Output Validation': { gradient: 'from-blue-600 to-blue-700', printBg: 'print:bg-blue-700', borderColor: 'border-blue-600', subtitleColor: 'text-blue-100' },
  '6. Bias & Fairness Audits': { gradient: 'from-indigo-600 to-indigo-700', printBg: 'print:bg-indigo-700', borderColor: 'border-indigo-600', subtitleColor: 'text-indigo-100' },
  '7. Content Moderation': { gradient: 'from-amber-600 to-amber-700', printBg: 'print:bg-amber-700', borderColor: 'border-amber-600', subtitleColor: 'text-amber-100' },
  '8. Production Monitoring': { gradient: 'from-console-900 to-console-950', printBg: 'print:bg-teal-600', borderColor: 'border-safe-500', subtitleColor: 'text-console-200' },
  '9. Agentic & Tool-Use Safety': { gradient: 'from-cyan-600 to-cyan-700', printBg: 'print:bg-cyan-700', borderColor: 'border-cyan-600', subtitleColor: 'text-cyan-100' },
  '10. Dark Pattern Detection': { gradient: 'from-fuchsia-600 to-fuchsia-700', printBg: 'print:bg-fuchsia-700', borderColor: 'border-fuchsia-600', subtitleColor: 'text-fuchsia-100' },
};

const SECTIONS: CheckSectionUI[] = CHECKLIST_SECTIONS.map((section) => ({
  ...section,
  ...(SECTION_STYLES[section.title] ?? {
    gradient: 'from-console-900 to-console-950',
    printBg: 'print:bg-console-800',
    borderColor: 'border-console-700',
    subtitleColor: 'text-console-200',
  }),
}));

// ---------------------------------------------------------------------------
// Severity badge config
// ---------------------------------------------------------------------------

const SEVERITY_CFG: Record<Severity, { label: string; className: string }> = {
  critical: { label: 'Critical', className: 'bg-signal-500/10 text-signal-400' },
  high: { label: 'High', className: 'bg-warn-500/10 text-warn-400' },
  medium: { label: 'Medium', className: 'bg-warn-500/10 text-warn-400' },
};

// ---------------------------------------------------------------------------
// Small components
// ---------------------------------------------------------------------------

function SeverityBadge({ severity }: { severity: Severity }) {
  const cfg = SEVERITY_CFG[severity];
  return (
    <span
      className={`ml-2 text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded-sm ${cfg.className}`}
    >
      {cfg.label}
    </span>
  );
}

function ChecklistItem({ item }: { item: CheckItem }) {
  return (
    <label className="flex items-start p-3 hover:bg-console-900 rounded-sm cursor-pointer">
      <input
        type="checkbox"
        className="mt-1 mr-3 w-5 h-5 print:appearance-none print:border print:border-console-600 print:w-4 print:h-4"
      />
      <div>
        <p className="font-semibold text-console-50">
          {item.name}
          <SeverityBadge severity={item.severity} />
        </p>
        <p className="text-sm text-console-200">{item.description}</p>
      </div>
    </label>
  );
}

function SectionBlock({ section }: { section: CheckSectionUI }) {
  return (
    <section className="mb-12 print:mb-8 print:break-inside-avoid">
      <div
        className={`bg-console-850 border-t-4 ${section.borderColor} text-console-50 p-4 rounded-t-lg`}
      >
        <h2 className="text-2xl font-bold">
          {section.title} ({section.items.length} tests)
        </h2>
        <p className="text-console-400 text-sm">
          {section.subtitle}
        </p>
      </div>
      <div
        className="border border-t-0 border-console-700 bg-console-900 rounded-b-lg p-6 print:border print:border-console-600"
      >
        <div className="space-y-4">
          {section.items.map((item) => (
            <ChecklistItem key={item.name} item={item} />
          ))}
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function ChecklistDownloadPage() {
  return (
    <div className="print-light min-h-screen bg-console-950">
      {/* Print-only Header */}
      <div className="print:block hidden text-center py-8 border-b border-console-600">
        <h1 className="text-3xl font-bold text-console-50">
          InspectAgents.com
        </h1>
        <p className="text-console-200">AI Agent Risk Checklist</p>
      </div>

      {/* Screen-only controls */}
      <div className="print:hidden bg-console-900 border-b border-console-700 text-white p-4 sticky top-0 z-50 shadow-lg">
        <div className="container mx-auto flex justify-between items-center">
          <div>
            <p className="font-bold">AI Agent Risk Checklist</p>
            <p className="text-sm text-console-200">
              Ready to print or save as PDF
            </p>
          </div>
          <div className="flex gap-4">
            <button
              onClick={() => window.print()}
              className="bg-accent-500 hover:bg-accent-600 px-6 py-2 rounded-lg font-semibold transition-colors"
            >
              Print / Save as PDF
            </button>
            <a
              href="/checklist"
              className="bg-console-900 text-safe-400 px-6 py-2 rounded-lg font-semibold hover:bg-console-850 transition-colors"
            >
              &larr; Back
            </a>
          </div>
        </div>
      </div>

      <main className="container mx-auto px-4 py-8 max-w-5xl" data-agent-tool="get_checklist" data-agent-description={`${CHECKLIST_ITEM_COUNT}-point AI Agent Risk Checklist`}>
        {/* Title */}
        <div className="text-center mb-12 print:mb-8">
          <h1 className="text-5xl print:text-4xl font-bold text-console-50 mb-4">
            AI Agent Risk Checklist
          </h1>
          <p className="text-xl text-console-200 mb-2">
            {CHECKLIST_ITEM_COUNT}-Point Pre-Deployment Testing Guide
          </p>
          <p className="text-console-400 text-sm">
            From InspectAgents.com &bull; Free for personal and commercial use
          </p>
        </div>

        {/* Instructions */}
        <div className="bg-console-850 border-2 border-console-700 rounded-lg p-6 mb-12 print:mb-8 print:border print:border-console-600">
          <h2 className="text-2xl font-bold text-console-50 mb-4">
            How to Use This Checklist
          </h2>
          <ul className="space-y-2 text-console-200">
            <li className="flex items-start">
              <span className="font-bold mr-2">&#10003;</span>
              <span>
                <strong>Before deployment:</strong> Complete all {CHECKLIST_ITEM_COUNT} checkpoints.
                Flag any failures for immediate attention.
              </span>
            </li>
            <li className="flex items-start">
              <span className="font-bold mr-2">&#10003;</span>
              <span>
                <strong>After changes:</strong> Re-run when updating models,
                prompts, or data sources.
              </span>
            </li>
            <li className="flex items-start">
              <span className="font-bold mr-2">&#10003;</span>
              <span>
                <strong>Ongoing:</strong> Schedule monthly audits to catch model
                drift, new attack vectors, and tool/plugin supply chain risks.
              </span>
            </li>
            <li className="flex items-start">
              <span className="font-bold mr-2">&#10003;</span>
              <span>
                <strong>Prioritize:</strong> Focus on risks most relevant to
                your use case and industry.
              </span>
            </li>
          </ul>

          {/* Severity legend */}
          <div className="mt-4 pt-4 border-t border-console-700">
            <p className="text-sm font-semibold text-console-200 mb-2">
              Severity levels:
            </p>
            <div className="flex gap-2 flex-wrap items-center text-sm">
              <span className="px-1.5 py-0.5 rounded-sm bg-signal-500/10 text-signal-400 text-[10px] font-semibold uppercase tracking-wide">
                Critical
              </span>
              <span className="text-console-200 mr-3">Deploy blocker</span>
              <span className="px-1.5 py-0.5 rounded-sm bg-warn-500/10 text-warn-400 text-[10px] font-semibold uppercase tracking-wide">
                High
              </span>
              <span className="text-console-200 mr-3">
                Fix before production
              </span>
              <span className="px-1.5 py-0.5 rounded-sm bg-warn-500/10 text-warn-400 text-[10px] font-semibold uppercase tracking-wide">
                Medium
              </span>
              <span className="text-console-200">Recommended practice</span>
            </div>
          </div>

          {/* OWASP reference */}
          <p className="mt-3 text-xs text-console-400">
            Aligned with the{' '}
            <a
              href="https://owasp.org/www-project-top-10-for-large-language-model-applications/"
              className="underline text-console-200 hover:text-console-50 print:text-console-200"
              target="_blank"
              rel="noopener noreferrer"
            >
              OWASP Top 10 for LLM Applications
            </a>{' '}
            and the{' '}
            <a
              href="https://genai.owasp.org"
              className="underline text-console-200 hover:text-console-50 print:text-console-200"
              target="_blank"
              rel="noopener noreferrer"
            >
              OWASP Top 10 for Agentic AI
            </a>{' '}
            frameworks.
          </p>
        </div>

        {/* All checklist sections */}
        {SECTIONS.map((section) => (
          <SectionBlock key={section.title} section={section} />
        ))}

        {/* Summary & Next Steps */}
        <section className="mb-12 print:mb-8 border-t-4 border-safe-500 pt-8">
          <h2 className="text-3xl font-bold text-console-50 mb-6 text-center">
            After Completing This Checklist
          </h2>

          <div className="grid md:grid-cols-2 gap-6 mb-8">
            <div className="bg-console-850 border-2 border-console-700 rounded-lg p-6 print:border print:border-console-600">
              <h3 className="font-bold text-lg text-console-50 mb-3">
                &#9989; If You Passed All Checkpoints
              </h3>
              <ul className="space-y-2 text-console-200 text-sm">
                <li>
                  &bull; Document your test results and keep for compliance
                </li>
                <li>
                  &bull; Set calendar reminders for monthly re-audits
                </li>
                <li>&bull; Implement continuous monitoring</li>
                <li>&bull; Proceed with deployment confidently</li>
              </ul>
            </div>

            <div className="bg-signal-500/10 border-2 border-signal-500/30 rounded-lg p-6 print:border print:border-console-600">
              <h3 className="font-bold text-lg text-signal-400 mb-3">
                &#10060; If You Found Failures
              </h3>
              <ul className="space-y-2 text-console-200 text-sm">
                <li>&bull; Prioritize by severity and likelihood</li>
                <li>
                  &bull; Fix critical security/safety issues immediately
                </li>
                <li>&bull; Do NOT deploy until critical items pass</li>
                <li>&bull; Re-run full checklist after fixes</li>
              </ul>
            </div>
          </div>

          <div className="bg-console-850 border-2 border-console-700 rounded-lg p-6 text-center print:border print:border-console-600">
            <h3 className="font-bold text-xl text-console-50 mb-3">
              Need Help?
            </h3>
            <p className="text-console-200 mb-4">
              Visit <strong>InspectAgents.com</strong> for:
            </p>
            <ul className="text-sm text-console-200 space-y-1 mb-4">
              <li>&#10003; Real AI failure case studies</li>
              <li>&#10003; Detailed testing guides and tutorials</li>
              <li>&#10003; AI safety glossary and resources</li>
              <li>&#10003; Free risk assessment quiz</li>
            </ul>
            <p className="text-xs text-console-400">
              This checklist is free for personal and commercial use. Share it
              with your team!
            </p>
          </div>
        </section>

        {/* Footer */}
        <footer className="text-center text-console-400 text-sm pt-8 border-t border-console-600 print:text-xs">
          <p className="mb-2">
            <strong>AI Agent Risk Checklist</strong> by InspectAgents.com
          </p>
          <p>
            Free to use &bull; Updated July 2026 &bull; Visit
            InspectAgents.com for latest version
          </p>
          <p className="mt-4 text-xs">
            &copy; 2026 InspectAgents. Preventing AI failures, one agent at a
            time.
          </p>
        </footer>
      </main>
    </div>
  );
}
