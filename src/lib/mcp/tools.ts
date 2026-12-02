/**
 * MCP Tool definitions for InspectAgents.
 *
 * Five tools exposing the core site capabilities to AI agents:
 *   1. search_failures  – Search/filter the AI failures database
 *   2. get_failure       – Get full details of a single failure
 *   3. assess_risk       – Run the AI risk assessment quiz
 *   4. get_checklist     – Retrieve the testing checklist
 *   5. submit_feedback   – Submit feedback / incident reports
 */

import { z } from 'zod';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { failures } from '@/app/failures/data';
import { calculateRiskLevel as calculateEmailRiskLevel } from '@/lib/email';
import { recordFeedback } from '@/lib/feedback';
import { validateIdempotencyKey } from '@/lib/idempotency';
import {
  FAILURE_CATEGORIES,
  FAILURE_SEVERITIES,
  filterFailures,
  findFailure,
  toFailureRecord,
} from '@/lib/failures-search';
import {
  CHECKLIST_SECTIONS,
  CHECKLIST_ITEM_COUNT,
  filterChecklist,
  type Severity,
} from '@/lib/mcp/data/checklist';

/** Names of every registered tool; the MCP route rejects other names with -32602. */
export const TOOL_NAMES = [
  'search_failures',
  'get_failure',
  'assess_risk',
  'get_checklist',
  'submit_feedback',
] as const;

// ── Risk calculation (delegates to shared logic in src/lib/email.ts) ────────

function calculateRiskLevel(answers: {
  currentlyUsing: string;
  biggestFears: string[];
}): 'low' | 'medium' | 'high' {
  // Map MCP tool field names → email.ts field names
  return calculateEmailRiskLevel({
    currentUsage: answers.currentlyUsing,
    biggestFears: answers.biggestFears,
    email: '', // not needed for risk calculation
  });
}

// ── Recommendation text by risk level ───────────────────────────────────────

const RISK_RECOMMENDATIONS: Record<string, string[]> = {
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

// ── Output schemas (what structuredContent carries) ─────────────────────────

const failureRecordShape = {
  id: z.string().describe('Stable failure id, usable with get_failure'),
  title: z.string(),
  company: z.string(),
  date: z.string().describe('Incident date (YYYY-MM-DD or YYYY-MM)'),
  category: z.enum(FAILURE_CATEGORIES),
  severity: z.enum(FAILURE_SEVERITIES),
  description: z.string(),
  impact: z.string(),
  cost: z.string().nullable().describe('Reported cost impact, null when unknown'),
  source: z.string().describe('Publication that reported the incident'),
  sourceUrl: z.string().describe('Link to the source report'),
  prevention: z.array(z.string()).describe('Prevention strategies'),
};

const failureSummaryShape = {
  id: failureRecordShape.id,
  title: failureRecordShape.title,
  company: failureRecordShape.company,
  date: failureRecordShape.date,
  category: failureRecordShape.category,
  severity: failureRecordShape.severity,
  description: failureRecordShape.description,
  impact: failureRecordShape.impact,
  cost: failureRecordShape.cost,
  prevention: failureRecordShape.prevention,
};

const checklistItemShape = {
  name: z.string(),
  description: z.string(),
  severity: z.enum(['critical', 'high', 'medium']),
};

/** Return the same object as structuredContent and as JSON text. */
function structured<T extends Record<string, unknown>>(data: T) {
  return {
    structuredContent: data,
    content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }],
  };
}

function toolError(data: Record<string, unknown>) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(data) }],
    isError: true,
  };
}

// ── Register all tools on an McpServer instance ─────────────────────────────

export function registerTools(server: McpServer): void {
  // ──────────────────────── 1. search_failures ────────────────────────────
  server.registerTool(
    'search_failures',
    {
      title: 'Search AI Failures',
      description:
        'Search the InspectAgents database of documented, source-cited AI chatbot and agent failures. ' +
        'Use it when you need real incidents as evidence (e.g. prompt injection or hallucination cases), ' +
        'filtered by keyword, category, severity or year. Returns the total match count and up to `limit` ' +
        'incidents with id, title, company, date, category, severity, description, impact, cost and prevention steps.',
      inputSchema: {
        query: z
          .string()
          .optional()
          .describe('Free-text search across title, company, description, and impact'),
        category: z.enum(FAILURE_CATEGORIES).optional().describe('Filter by failure category'),
        severity: z.enum(FAILURE_SEVERITIES).optional().describe('Filter by severity level'),
        year: z.number().int().optional().describe('Filter by year of incident (e.g. 2024)'),
        limit: z
          .number()
          .int()
          .min(1)
          .max(50)
          .default(10)
          .describe('Maximum number of results to return (default 10, max 50)'),
      },
      outputSchema: {
        total: z.number().int().describe('Number of incidents matching the filters'),
        returned: z.number().int().describe('Number of incidents in this response'),
        failures: z.array(z.object(failureSummaryShape)),
      },
      annotations: {
        title: 'Search AI Failures',
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ query, category, severity, year, limit }) => {
      const matches = filterFailures({ query, category, severity, year });
      const page = matches.slice(0, limit);
      return structured({
        total: matches.length,
        returned: page.length,
        failures: page.map((f) => {
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { source, sourceUrl, ...summary } = toFailureRecord(f);
          return summary;
        }),
      });
    }
  );

  // ──────────────────────── 2. get_failure ────────────────────────────────
  server.registerTool(
    'get_failure',
    {
      title: 'Get Failure Details',
      description:
        'Get the full record of one documented AI failure by its id (ids come from search_failures, ' +
        'e.g. "chevrolet-car-sale"). Use it when you need to cite an incident precisely. Returns description, ' +
        'impact, cost, source name, source URL and prevention strategies; an unknown id returns isError with the valid ids.',
      inputSchema: {
        id: z.string().describe('The unique failure ID (e.g. "chevrolet-car-sale")'),
      },
      outputSchema: failureRecordShape,
      annotations: {
        title: 'Get Failure Details',
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ id }) => {
      const failure = findFailure(id);
      if (!failure) {
        return toolError({
          error: 'Failure not found',
          code: 'NOT_FOUND',
          message: `No failure with ID "${id}" exists. Use search_failures to find valid IDs.`,
          available_ids: failures.map((f) => f.id),
        });
      }
      return structured(toFailureRecord(failure));
    }
  );

  // ──────────────────────── 3. assess_risk ────────────────────────────────
  server.registerTool(
    'assess_risk',
    {
      title: 'Assess AI Deployment Risk',
      description:
        'Score the risk of an AI agent or chatbot deployment from two answers: how far along the deployment is ' +
        'and which failure types worry the team most. Use it when a user asks whether their AI rollout is risky ' +
        'or what to test first. Returns riskLevel (low/medium/high), a label, a summary, recommendations and next-step links.',
      inputSchema: {
        currentlyUsing: z
          .enum(['yes', 'planning', 'no'])
          .describe(
            'Are you using AI agents in your business? "yes" = live in production, "planning" = deploying soon, "no" = just researching'
          ),
        biggestFears: z
          .array(z.enum(['hallucinations', 'security', 'reputation', 'cost', 'dontKnow']))
          .min(1)
          .describe(
            'What worries you most? Select one or more: hallucinations, security, reputation, cost, dontKnow'
          ),
      },
      outputSchema: {
        riskLevel: z.enum(['low', 'medium', 'high']),
        riskLabel: z.string(),
        summary: z.string(),
        recommendations: z.array(z.string()),
        nextSteps: z.object({
          checklist: z.string().describe('URL of the risk checklist'),
          failures: z.string().describe('URL of the failures database'),
          guide: z.string().describe('URL of the testing guide'),
        }),
      },
      annotations: {
        title: 'Assess AI Deployment Risk',
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ currentlyUsing, biggestFears }) => {
      const riskLevel = calculateRiskLevel({ currentlyUsing, biggestFears });
      return structured({
        riskLevel,
        riskLabel:
          riskLevel === 'high'
            ? '🔴 High Risk'
            : riskLevel === 'medium'
              ? '🟡 Medium Risk'
              : '🟢 Low Risk',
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
      });
    }
  );

  // ──────────────────────── 4. get_checklist ──────────────────────────────
  server.registerTool(
    'get_checklist',
    {
      title: 'Get Testing Checklist',
      description:
        `Retrieve the InspectAgents ${CHECKLIST_ITEM_COUNT}-point AI Agent Risk Checklist for pre-deployment testing. ` +
        'Use it to build a test plan or audit an AI agent before launch. With no filters it returns every section ' +
        'with its items; with severity, section or query it returns the matching items, each with its section name.',
      inputSchema: {
        severity: z
          .enum(['critical', 'high', 'medium'])
          .optional()
          .describe('Filter by severity level'),
        section: z
          .string()
          .optional()
          .describe('Filter by section name (e.g. "Hallucination", "Prompt Injection", "Security")'),
        query: z
          .string()
          .optional()
          .describe('Free-text search across item names and descriptions'),
      },
      outputSchema: {
        total: z.number().int().describe('Number of checklist items returned'),
        sections: z
          .array(
            z.object({
              title: z.string(),
              subtitle: z.string(),
              count: z.number().int(),
              items: z.array(z.object(checklistItemShape)),
            })
          )
          .optional()
          .describe('Present when no filter is given: the full checklist by section'),
        filters: z
          .object({
            severity: z.string().optional(),
            section: z.string().optional(),
            query: z.string().optional(),
          })
          .optional()
          .describe('Present when filtering: the filters applied'),
        items: z
          .array(z.object({ ...checklistItemShape, section: z.string() }))
          .optional()
          .describe('Present when filtering: matching items with their section'),
        source: z.string().optional(),
        note: z.string().optional(),
      },
      annotations: {
        title: 'Get Testing Checklist',
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    async ({ severity, section, query }) => {
      if (severity || section || query) {
        const items = filterChecklist({
          severity: severity as Severity | undefined,
          section,
          query,
        });
        return structured({
          total: items.length,
          filters: { severity, section, query },
          items,
        });
      }

      return structured({
        total: CHECKLIST_SECTIONS.reduce((sum, s) => sum + s.items.length, 0),
        sections: CHECKLIST_SECTIONS.map((s) => ({
          title: s.title,
          subtitle: s.subtitle,
          count: s.items.length,
          items: s.items,
        })),
        source: 'https://inspectagents.com/checklist/',
        note: 'Aligned with the OWASP Top 10 for LLM Applications framework.',
      });
    }
  );

  // ──────────────────────── 5. submit_feedback ────────────────────────────
  server.registerTool(
    'submit_feedback',
    {
      title: 'Submit Feedback',
      description:
        'Send feedback, a correction to an existing incident, a suggestion, or a report of a new AI failure to the ' +
        'InspectAgents team for review. Use it only when the user wants to contribute or correct data. Returns a ' +
        'submission id; pass idempotencyKey so a retry returns the same id instead of creating a duplicate. ' +
        'Pass test: true to try the call in test mode: it is validated but nothing is recorded.',
      inputSchema: {
        type: z
          .enum(['feedback', 'correction', 'incident', 'suggestion'])
          .describe(
            'Type of submission: feedback, correction (fix existing entry), incident (report new failure), or suggestion'
          ),
        message: z
          .string()
          .min(1)
          .max(5000)
          .describe('The feedback content, incident description, or correction details (max 5000 chars)'),
        source: z
          .string()
          .max(200)
          .optional()
          .describe('Identifier of the AI agent submitting (e.g. "Claude", "ChatGPT")'),
        url: z.string().url().max(500).optional().describe('Reference URL if applicable'),
        idempotencyKey: z
          .string()
          .min(1)
          .max(255)
          .optional()
          .describe('Client-chosen unique key (e.g. a UUID). Retrying with the same key returns the same submission id.'),
        test: z
          .boolean()
          .optional()
          .describe(
            'Test mode (sandbox): true validates the submission and returns the normal result with test: true, but records nothing and notifies nobody.'
          ),
      },
      outputSchema: {
        success: z.boolean(),
        id: z.string().describe('Submission id (derived from idempotencyKey when one is given)'),
        message: z.string(),
        note: z.string(),
        replayed: z.boolean().describe('True when this is a repeat of an earlier call with the same idempotencyKey'),
        test: z.boolean().optional().describe('True when the call ran in test mode and nothing was recorded'),
      },
      annotations: {
        title: 'Submit Feedback',
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    async ({ type, message, source, url, idempotencyKey, test }) => {
      if (idempotencyKey) {
        const keyError = validateIdempotencyKey(idempotencyKey);
        if (keyError) return toolError({ error: keyError, code: 'INVALID_IDEMPOTENCY_KEY' });
      }
      const outcome = recordFeedback(
        { type, message, source, url },
        { channel: 'mcp', idempotencyKey, test: test === true }
      );
      if (outcome.kind === 'conflict') {
        return toolError({
          error: 'This idempotencyKey was already used with different arguments. Use a new key for a new submission.',
          code: 'IDEMPOTENCY_KEY_REUSED',
        });
      }
      return structured({ ...outcome.result, replayed: outcome.kind === 'replayed' });
    }
  );
}
