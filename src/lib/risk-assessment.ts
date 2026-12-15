/**
 * Deployment risk assessment shared by the MCP tool assess_risk and the A2A skill assess-ai-risk.
 */

import { calculateRiskLevel as calculateEmailRiskLevel } from '@/lib/email';
import { CHECKLIST_ITEM_COUNT } from '@/lib/mcp/data/checklist';
import { consultationHelp, type ConsultationHelp } from '@/lib/consultation-help';
import { parseExposureAnswers, scoreExposure, type ExposureAnswers } from '@/lib/exposure';
import { matchRealIncidents } from '@/lib/exposure-data';

export const CURRENT_USAGE = ['yes', 'planning', 'no'] as const;
export const RISK_FEARS = ['hallucinations', 'security', 'reputation', 'cost', 'dontKnow'] as const;

export type CurrentUsage = (typeof CURRENT_USAGE)[number];
export type RiskFear = (typeof RISK_FEARS)[number];
export type RiskLevel = 'low' | 'medium' | 'high';

export interface RiskInput {
  currentlyUsing: CurrentUsage;
  biggestFears: RiskFear[];
  /** Optional Agent Exposure Check answers (validated here) */
  exposure?: unknown;
}

export interface RiskResult {
  riskLevel: RiskLevel;
  riskLabel: string;
  summary: string;
  recommendations: string[];
  nextSteps: { checklist: string; failures: string; guide: string };
  exposure?: Record<string, unknown>;
  help: ConsultationHelp;
  [key: string]: unknown;
}

const RISK_RECOMMENDATIONS: Record<RiskLevel, string[]> = {
  high: [
    'Immediately audit all production AI agents for prompt injection vulnerabilities',
    'Implement output validation and content filtering on all chatbot responses',
    'Set up real-time monitoring with kill-switch capability',
    `Run the full ${CHECKLIST_ITEM_COUNT}-point InspectAgents checklist before any new deployment`,
    'Consider a professional red-team assessment',
  ],
  medium: [
    'Schedule a comprehensive security review of your AI deployment pipeline',
    'Implement guardrails for hallucination detection and prompt injection',
    'Set up monitoring dashboards for AI agent behavior',
    'Use the InspectAgents checklist as a pre-deployment gate',
  ],
  low: [
    'Review common AI failure patterns before your first deployment',
    'Familiarize yourself with the InspectAgents failures database',
    'Start with the AI Risk Checklist to build a testing plan',
    'Consider prompt injection risks even at the research stage',
  ],
};

export function calculateRiskLevel(answers: { currentlyUsing: string; biggestFears: string[] }): RiskLevel {
  // Map the agent-facing field names to the quiz field names in src/lib/email.ts
  return calculateEmailRiskLevel({
    currentUsage: answers.currentlyUsing,
    biggestFears: answers.biggestFears,
    email: '', // not needed for risk calculation
  });
}

/** Score a deployment; an invalid `exposure` gives `{ ok: false }` with the reason. */
export function assessRisk(input: RiskInput): { ok: true; result: RiskResult } | { ok: false; error: string } {
  const riskLevel = calculateRiskLevel(input);
  let exposure: Record<string, unknown> | undefined;
  if (input.exposure !== undefined) {
    const parsed = parseExposureAnswers(input.exposure);
    if (!parsed.ok) return { ok: false, error: parsed.error };
    const answers: ExposureAnswers = parsed.answers;
    exposure = {
      ...scoreExposure(answers),
      incidents: matchRealIncidents(answers).map(({ id, company, year, tldr }) => ({ id, company, year, tldr })),
    };
  }
  return {
    ok: true,
    result: {
      riskLevel,
      riskLabel: riskLevel === 'high' ? '🔴 High Risk' : riskLevel === 'medium' ? '🟡 Medium Risk' : '🟢 Low Risk',
      summary:
        riskLevel === 'high'
          ? 'Your AI deployment has significant risk factors. Immediate action recommended.'
          : riskLevel === 'medium'
            ? 'You have moderate risk. Structured testing will help reduce exposure.'
            : 'Your risk is currently low, but proactive testing is still recommended.',
      recommendations: RISK_RECOMMENDATIONS[riskLevel],
      nextSteps: {
        checklist: 'https://inspectagents.com/checklist/',
        failures: 'https://inspectagents.com/failures/',
        guide: 'https://inspectagents.com/blog/how-to-test-ai-agents/',
      },
      ...(exposure ? { exposure } : {}),
      help: consultationHelp(),
    },
  };
}
