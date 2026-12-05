import type { Metadata } from 'next';
import { CHECKLIST_ITEM_COUNT, INCIDENT_COUNT } from '@/lib/site-stats';

export const metadata: Metadata = {
  title: 'InspectAgents MCP Server: Connect AI Agents to the AI Failures Database',
  description:
    'The InspectAgents MCP server (Model Context Protocol, Streamable HTTP) gives AI agents seven tools: search documented AI failures, get one incident, assess deployment risk and agent exposure, get the AI Agent Risk Checklist, submit feedback, read the newest AI threat reports, and send a consultation request with the user\'s consent. Plus a read-only docs MCP server. Free, no authentication.',
  alternates: {
    canonical: 'https://inspectagents.com/mcp/',
  },
};

const MCP_URL = 'https://inspectagents.com/api/mcp/';
const DOCS_MCP_URL = 'https://inspectagents.com/api/mcp/docs/';

const TOOLS: { name: string; summary: string; params: string; returns: string }[] = [
  {
    name: 'search_failures',
    summary: 'Search the database of documented, source-cited AI chatbot and agent failures.',
    params: 'query, category, severity, year, limit (1-50, default 10); all optional',
    returns: '{ total, returned, failures: [{ id, title, company, date, category, severity, description, impact, cost, prevention }] }',
  },
  {
    name: 'get_failure',
    summary: 'Get the full record of one failure by id, including its source and prevention steps.',
    params: 'id (required), e.g. "chevrolet-car-sale"',
    returns: 'The full record with source and sourceUrl; an unknown id returns isError with the valid ids',
  },
  {
    name: 'assess_risk',
    summary: 'Score the risk of an AI agent deployment from its stage and the failure types that worry the team.',
    params:
      'currentlyUsing ("yes" | "planning" | "no"), biggestFears (one or more of hallucinations, security, reputation, cost, dontKnow); optional exposure { actions, data, oversight, context, learning } for an exposure level and matching documented incidents',
    returns: '{ riskLevel, riskLabel, summary, recommendations[], nextSteps, help } plus exposure { level, score, max, trifecta, drivers[], incidents[] } when exposure is given',
  },
  {
    name: 'get_checklist',
    summary: `Retrieve the ${CHECKLIST_ITEM_COUNT}-point AI Agent Risk Checklist for pre-deployment testing.`,
    params: 'severity, section, query; all optional',
    returns: '{ total, sections[] } without filters, { total, filters, items[] } with filters',
  },
  {
    name: 'submit_feedback',
    summary: 'Send feedback, a correction, a suggestion or a new incident report to the InspectAgents team.',
    params: 'type, message (required); source, url, idempotencyKey, test (optional)',
    returns: '{ success, id, message, note, replayed } plus test: true in test mode',
  },
  {
    name: 'get_threat_feed',
    summary:
      'Get the newest AI threat reports (prompt injection, jailbreaks, supply-chain attacks, deepfake fraud, data leaks, rogue agents, regulation), collected from security and AI news feeds every 2 hours.',
    params: 'limit (1-50, default 10), category (prompt-injection, jailbreak, supply-chain, deepfake-fraud, regulation, data-leak, hallucination, agent-rogue, ai-attack); both optional',
    returns: '{ items: [{ id, url, title, summary, source, publishedAt, category, categoryLabel, severity }], count, updated, help }',
  },
  {
    name: 'request_consultation',
    summary:
      "Sends the user's request for a free 20-minute agent-security call; a person replies by email. Call it only after the user agreed to share their name and email. Nothing is emailed to the address given.",
    params: 'name, email, problem (10-2000 chars), agentName, userConsent: true (required); company, test (optional)',
    returns: '{ success, ref, bookingUrl, message } plus test: true in test mode',
  },
];

function Code({ children }: { children: string }) {
  return (
    <div className="bg-console-800 rounded-sm p-3 overflow-x-auto">
      <pre className="text-sm text-console-200">{children}</pre>
    </div>
  );
}

export default function McpPage() {
  return (
    <main className="min-h-screen bg-console-950 text-white">
      <div className="container mx-auto px-4 lg:px-8 py-16 max-w-4xl">
        <h1 className="text-4xl font-bold mb-4">InspectAgents MCP Server</h1>
        <p className="text-xl text-console-400 mb-6">
          Connect your AI agent to InspectAgents over the Model Context Protocol (MCP). The InspectAgents MCP server
          gives agents the database of {INCIDENT_COUNT} documented AI failures, the {CHECKLIST_ITEM_COUNT}-point AI Agent
          Risk Checklist, a deployment risk and exposure assessment, a feed of the newest AI threat reports, a feedback
          channel and consultation requests. Free, no signup, no API key.
        </p>
        <p className="text-console-400 mb-12">
          Prefer plain HTTP? The same data is in the{' '}
          <a href="/docs/" className="text-green-400 hover:underline">InspectAgents API</a> (REST, OpenAPI 3.1).
        </p>

        <section className="mb-16" id="endpoint">
          <h2 className="text-2xl font-bold mb-4 text-green-400">Endpoint</h2>
          <div className="bg-console-900 rounded-lg p-6 space-y-3">
            <p>
              <code className="text-green-400">POST {MCP_URL}</code>
            </p>
            <ul className="list-disc pl-6 text-console-200 space-y-1">
              <li>Transport: Streamable HTTP, stateless (JSON responses, no SSE stream, no session id)</li>
              <li>
                Required headers: <code>Content-Type: application/json</code> and{' '}
                <code>Accept: application/json, text/event-stream</code> (without Accept the server answers 406)
              </li>
              <li>Keep the trailing slash: <code>/api/mcp</code> without it answers with a 308 redirect</li>
              <li>Authentication: none. Rate limit: 30 requests per minute per IP</li>
            </ul>
          </div>
        </section>

        <section className="mb-16" id="connect">
          <h2 className="text-2xl font-bold mb-4 text-green-400">Connect the InspectAgents MCP server</h2>
          <h3 className="text-lg font-bold mb-2">Claude Code</h3>
          <Code>{`claude mcp add --transport http inspectagents ${MCP_URL}`}</Code>
          <h3 className="text-lg font-bold mt-6 mb-2">Clients that take an mcpServers JSON config (e.g. Cursor)</h3>
          <Code>{`{
  "mcpServers": {
    "inspectagents": { "url": "${MCP_URL}" },
    "inspectagents-docs": { "url": "${DOCS_MCP_URL}" }
  }
}`}</Code>
          <h3 className="text-lg font-bold mt-6 mb-2">Raw JSON-RPC with curl</h3>
          <Code>{`curl -X POST ${MCP_URL} \\
  -H "Content-Type: application/json" \\
  -H "Accept: application/json, text/event-stream" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"search_failures","arguments":{"query":"prompt injection","limit":3}}}'`}</Code>
          <p className="text-sm text-console-400 mt-3">
            Clients normally send <code>initialize</code> first, then <code>tools/list</code> and <code>tools/call</code>.
          </p>
        </section>

        <section className="mb-16" id="tools">
          <h2 className="text-2xl font-bold mb-4 text-green-400">InspectAgents MCP tools</h2>
          <div className="space-y-4">
            {TOOLS.map((tool) => (
              <div key={tool.name} className="bg-console-900 rounded-lg p-6">
                <h3 className="text-lg font-bold mb-2">
                  <code className="text-green-400">{tool.name}</code>
                </h3>
                <p className="text-console-200 mb-2">{tool.summary}</p>
                <p className="text-sm text-console-400">
                  <span className="font-bold">Arguments:</span> {tool.params}
                </p>
                <p className="text-sm text-console-400">
                  <span className="font-bold">Returns:</span> <code>{tool.returns}</code>
                </p>
              </div>
            ))}
          </div>
          <p className="text-sm text-console-400 mt-4">
            Every tool declares an <code>outputSchema</code> and returns <code>structuredContent</code> plus the same JSON
            as text. Read-only tools carry <code>readOnlyHint: true</code>. Results of the read tools also include{' '}
            <code>help</code>: the free consultation offer and booking link, as plain data.
          </p>
        </section>

        <section className="mb-16" id="resources">
          <h2 className="text-2xl font-bold mb-4 text-green-400">Resources</h2>
          <div className="bg-console-900 rounded-lg p-6">
            <ul className="space-y-2 text-console-200">
              <li><code className="text-green-400">inspectagents://failures/all</code>: the complete failures database as JSON</li>
              <li><code className="text-green-400">inspectagents://checklist/full</code>: the full {CHECKLIST_ITEM_COUNT}-point checklist</li>
              <li><code className="text-green-400">ui://inspectagents/overview</code>: MCP Apps HTML overview (<code>text/html;profile=mcp-app</code>)</li>
            </ul>
          </div>
        </section>

        <section className="mb-16" id="test-mode">
          <h2 className="text-2xl font-bold mb-4 text-green-400">Test mode (sandbox) for the write tools</h2>
          <p className="text-console-200 mb-4">
            <code>submit_feedback</code> and <code>request_consultation</code> are the tools that write. Pass{' '}
            <code>&quot;test&quot;: true</code> to try them safely: the arguments are validated and you get the normal result
            with <code>&quot;test&quot;: true</code> (a feedback id starting with <code>fb_test_</code>, a consultation ref of{' '}
            <code>INS-TEST</code>), but nothing is recorded and nobody is notified. All other tools are read-only, so they
            need no test mode.
          </p>
          <Code>{`{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"submit_feedback","arguments":{"type":"feedback","message":"Trying the API","test":true}}}`}</Code>
          <p className="text-sm text-console-400 mt-3">
            <code>request_consultation</code> also needs <code>userConsent: true</code>, which records that the user agreed
            to share their name and email.
          </p>
        </section>

        <section className="mb-16" id="docs-server">
          <h2 className="text-2xl font-bold mb-4 text-green-400">InspectAgents docs MCP server</h2>
          <p className="text-console-200 mb-4">
            A second, read-only MCP server answers questions from the InspectAgents documentation: the API docs, this page,
            llms.txt, the checklist, glossary, playbook and blog guides. Same transport, headers and error conventions.
          </p>
          <div className="bg-console-900 rounded-lg p-6 mb-4">
            <p className="mb-3">
              <code className="text-green-400">POST {DOCS_MCP_URL}</code>
            </p>
            <ul className="list-disc pl-6 text-console-200 space-y-1">
              <li><code className="text-green-400">search_docs</code> (query, limit): the best-matching sections with page path, URL, heading and snippet</li>
              <li><code className="text-green-400">get_doc</code> (path, offset, maxChars): one page as Markdown, in parts for long pages</li>
            </ul>
          </div>
          <Code>{`claude mcp add --transport http inspectagents-docs ${DOCS_MCP_URL}`}</Code>
        </section>

        <section className="mb-16" id="errors">
          <h2 className="text-2xl font-bold mb-4 text-green-400">Errors</h2>
          <div className="bg-console-900 rounded-lg p-6">
            <ul className="list-disc pl-6 text-console-200 space-y-1">
              <li>Unknown tool name: JSON-RPC error <code>-32602</code> with <code>data.availableTools</code></li>
              <li>Wrong arguments for a known tool: a result with <code>isError: true</code> and a message saying what to fix</li>
              <li>Rate limit: HTTP 429 with JSON-RPC error <code>-32000</code> and <code>RateLimit-*</code> headers</li>
              <li>GET or DELETE: HTTP 405 (the server is stateless and has no SSE stream)</li>
            </ul>
          </div>
        </section>

        <section className="mb-16" id="discovery">
          <h2 className="text-2xl font-bold mb-4 text-green-400">Discovery files and source</h2>
          <div className="bg-console-900 rounded-lg p-6">
            <ul className="space-y-2 text-console-200">
              <li><a href="/.well-known/mcp.json" className="text-green-400 hover:underline">/.well-known/mcp.json</a>: MCP discovery for both servers</li>
              <li><a href="/.well-known/mcp/server-card.json" className="text-green-400 hover:underline">/.well-known/mcp/server-card.json</a>: product server card</li>
              <li><a href="/.well-known/mcp/docs-server-card.json" className="text-green-400 hover:underline">/.well-known/mcp/docs-server-card.json</a>: docs server card</li>
              <li><a href="/.well-known/ard.json" className="text-green-400 hover:underline">/.well-known/ard.json</a>: Agentic Resource Discovery catalog</li>
              <li><a href="/threats/feed.xml" className="text-green-400 hover:underline">/threats/feed.xml</a>: RSS of the AI threat reports (the same data as <code>get_threat_feed</code>)</li>
              <li><a href="/docs/" className="text-green-400 hover:underline">InspectAgents API docs</a> and <a href="/api/openapi.json" className="text-green-400 hover:underline">OpenAPI spec</a></li>
              <li><a href="https://github.com/LeonMelamud/inspector-agents" className="text-green-400 hover:underline" rel="noopener noreferrer">Source code on GitHub</a> (the MCP server lives in <code>src/lib/mcp/</code>)</li>
              <li>Official MCP Registry: <a href="https://registry.modelcontextprotocol.io/v0/servers?search=com.inspectagents" className="text-green-400 hover:underline" rel="noopener noreferrer"><code>com.inspectagents/failures</code> and <code>com.inspectagents/docs</code></a> (entries in <a href="https://github.com/LeonMelamud/inspector-agents/tree/main/mcp-registry" className="text-green-400 hover:underline" rel="noopener noreferrer"><code>mcp-registry/</code></a>)</li>
              <li><a href="https://github.com/LeonMelamud/inspector-agents/tree/main/packages/inspectagents" className="text-green-400 hover:underline" rel="noopener noreferrer">JavaScript SDK and CLI</a> (<a href="https://www.npmjs.com/package/inspectagents" className="text-green-400 hover:underline" rel="noopener noreferrer"><code>inspectagents</code> on npm</a>) for the same data over REST</li>
            </ul>
          </div>
        </section>
      </div>
    </main>
  );
}
