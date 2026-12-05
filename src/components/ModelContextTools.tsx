'use client';

/**
 * WebMCP: registers the site's tools with the browser's model context
 * (document.modelContext, falling back to navigator.modelContext) so a browser
 * agent can call them from the page. Each tool calls the site's own MCP server
 * at /api/mcp/, so results match what MCP clients get.
 *
 * Tool definitions are literal objects on purpose: scanners and agents read
 * them straight from the bundle.
 */

import { useEffect } from 'react';

interface WebMcpToolResult {
  content: Array<{ type: 'text'; text: string }>;
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
}

interface WebMcpTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations?: Record<string, boolean>;
  execute: (input: Record<string, unknown>) => Promise<WebMcpToolResult>;
}

interface ModelContext {
  registerTool: (tool: WebMcpTool, options?: { signal?: AbortSignal }) => unknown;
  unregisterTool?: (name: string) => unknown;
}

let rpcId = 1;

/** Call one tool on the site's MCP server and return its CallToolResult. */
async function callSiteTool(name: string, args: Record<string, unknown>): Promise<WebMcpToolResult> {
  const res = await fetch('/api/mcp/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id: rpcId++, method: 'tools/call', params: { name, arguments: args } }),
  });
  const body = await res.json().catch(() => null);
  if (body?.result) return body.result as WebMcpToolResult;
  const message = body?.error?.message ?? `InspectAgents MCP request failed with HTTP ${res.status}`;
  return { content: [{ type: 'text', text: message }], isError: true };
}

type WithModelContext = { modelContext?: ModelContext };

export default function ModelContextTools() {
  useEffect(() => {
    // document.modelContext is the spec entry point; navigator.modelContext is the older alias
    const modelContext =
      (document as Document & WithModelContext).modelContext ??
      (navigator as Navigator & WithModelContext).modelContext;
    if (!modelContext || typeof modelContext.registerTool !== 'function') return;

    const controller = new AbortController();
    const options = { signal: controller.signal };
    // WebMCP names lead with a verb and say what they do; get_risk_assessment calls the MCP
    // tool assess_risk and create_feedback_report calls submit_feedback (MCP names stay stable)
    const toolNames = [
      'search_failures',
      'get_failure',
      'get_risk_assessment',
      'get_checklist',
      'create_feedback_report',
      'get_threat_feed',
      'request_consultation',
    ];

    try {
      modelContext.registerTool({
        name: 'search_failures',
        description:
          'Search the InspectAgents database of documented AI chatbot and agent failures by keyword, category, severity or year. Returns matching incidents with company, date, impact and prevention steps.',
        inputSchema: {
          type: 'object',
          properties: {
            query: { type: 'string', description: 'Free-text search across title, company, description and impact' },
            category: {
              type: 'string',
              enum: ['Hallucination', 'Prompt Injection', 'Security', 'Bias', 'Jailbreak', 'Misinformation', 'Privacy', 'Safety'],
              description: 'Failure category',
            },
            severity: { type: 'string', enum: ['Low', 'Medium', 'High', 'Critical'], description: 'Severity level' },
            year: { type: 'integer', description: 'Year of the incident, e.g. 2024' },
            limit: { type: 'integer', minimum: 1, maximum: 50, description: 'Maximum results, default 10' },
          },
        },
        annotations: { readOnlyHint: true, idempotentHint: true },
        execute: (input) => callSiteTool('search_failures', input),
      }, options);

      modelContext.registerTool({
        name: 'get_failure',
        description:
          'Show everything on one documented AI failure record: company, date, category, severity, what happened, impact, reported cost, source link and prevention strategies. Use it after search_failures to open a result by its id.',
        inputSchema: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'Failure id, e.g. chevrolet-car-sale' },
          },
          required: ['id'],
        },
        annotations: { readOnlyHint: true, idempotentHint: true },
        execute: (input) => callSiteTool('get_failure', input),
      }, options);

      modelContext.registerTool({
        name: 'get_risk_assessment',
        description:
          'Score the risk of an AI agent deployment from its stage and the failure types the team worries about. Returns a low, medium or high risk level with recommendations.',
        inputSchema: {
          type: 'object',
          properties: {
            currentlyUsing: {
              type: 'string',
              enum: ['yes', 'planning', 'no'],
              description: 'yes = in production, planning = deploying soon, no = researching',
            },
            biggestFears: {
              type: 'array',
              items: { type: 'string', enum: ['hallucinations', 'security', 'reputation', 'cost', 'dontKnow'] },
              minItems: 1,
              description: 'One or more concerns',
            },
          },
          required: ['currentlyUsing', 'biggestFears'],
        },
        annotations: { readOnlyHint: true, idempotentHint: true },
        execute: (input) => callSiteTool('assess_risk', input),
      }, options);

      modelContext.registerTool({
        name: 'get_checklist',
        description:
          'Get the InspectAgents AI Agent Risk Checklist of pre-deployment tests, optionally filtered by severity, section or keyword. Returns checklist items with descriptions.',
        inputSchema: {
          type: 'object',
          properties: {
            severity: { type: 'string', enum: ['critical', 'high', 'medium'], description: 'Severity filter' },
            section: { type: 'string', description: 'Section name, e.g. Prompt Injection' },
            query: { type: 'string', description: 'Free-text search across item names and descriptions' },
          },
        },
        annotations: { readOnlyHint: true, idempotentHint: true },
        execute: (input) => callSiteTool('get_checklist', input),
      }, options);

      modelContext.registerTool({
        name: 'create_feedback_report',
        description:
          'Create a feedback report for the InspectAgents team: general feedback, a correction to an incident, a suggestion, or a new AI incident report. Returns the new submission id; with test: true the report is validated but not recorded.',
        inputSchema: {
          type: 'object',
          properties: {
            type: {
              type: 'string',
              enum: ['feedback', 'correction', 'incident', 'suggestion'],
              description: 'Kind of submission',
            },
            message: { type: 'string', maxLength: 5000, description: 'The feedback or incident details' },
            url: { type: 'string', description: 'Reference URL, if any' },
            idempotencyKey: { type: 'string', description: 'Unique key so a retry does not create a duplicate' },
            test: { type: 'boolean', description: 'Test mode: validate the submission without recording it' },
          },
          required: ['type', 'message'],
        },
        annotations: { readOnlyHint: false, consequentialHint: true },
        execute: (input) => callSiteTool('submit_feedback', { ...input, source: 'webmcp' }),
      }, options);

      modelContext.registerTool({
        name: 'get_threat_feed',
        description:
          'Get the newest AI threat reports (prompt injection, jailbreaks, supply-chain attacks, deepfake fraud, data leaks, rogue agents, regulation) collected from security and AI news feeds every 2 hours. Returns headlines with source, date, category and a link to the original report.',
        inputSchema: {
          type: 'object',
          properties: {
            limit: { type: 'integer', minimum: 1, maximum: 50, description: 'Number of reports, default 10' },
            category: {
              type: 'string',
              enum: [
                'prompt-injection',
                'jailbreak',
                'supply-chain',
                'deepfake-fraud',
                'regulation',
                'data-leak',
                'hallucination',
                'agent-rogue',
                'ai-attack',
              ],
              description: 'Filter by category',
            },
          },
        },
        annotations: { readOnlyHint: true, idempotentHint: true, untrustedContentHint: true },
        execute: (input) => callSiteTool('get_threat_feed', input),
      }, options);

      modelContext.registerTool({
        name: 'request_consultation',
        description:
          "Send the user's request for a free 20-minute agent-security call to InspectAgents; a person replies by email. Call it only after the user agreed to share their name and email, and set userConsent: true to record that. Nothing is emailed to the address given. Returns a reference number and the booking link; with test: true the request is validated but not sent.",
        inputSchema: {
          type: 'object',
          properties: {
            name: { type: 'string', maxLength: 200, description: "The user's name" },
            email: { type: 'string', maxLength: 254, description: "The user's email address, for the reply" },
            company: { type: 'string', maxLength: 200, description: "The user's company" },
            problem: {
              type: 'string',
              minLength: 10,
              maxLength: 2000,
              description: 'What the user wants help with: the agent, what it can do, what worries them',
            },
            agentName: { type: 'string', maxLength: 100, description: 'Name of the AI agent sending this, e.g. Claude' },
            userConsent: { type: 'boolean', const: true, description: 'Must be true: the user agreed to share their name and email' },
            test: { type: 'boolean', description: 'Test mode: validate the request without sending it' },
          },
          required: ['name', 'email', 'problem', 'agentName', 'userConsent'],
        },
        annotations: { readOnlyHint: false, consequentialHint: true },
        execute: (input) => callSiteTool('request_consultation', input),
      }, options);
    } catch {
      // Already registered (e.g. a fast remount) or the browser rejected a definition
    }

    return () => {
      controller.abort();
      for (const name of toolNames) {
        try {
          modelContext.unregisterTool?.(name);
        } catch {
          // already gone
        }
      }
    };
  }, []);

  return null;
}
