import type { Metadata } from 'next';
import Link from 'next/link';
import { CHECKLIST_ITEM_COUNT } from '@/lib/mcp/data/checklist';

export const metadata: Metadata = {
  title: 'InspectAgents API Documentation: REST API and MCP Server',
  description: 'InspectAgents API docs: the versioned REST API (/api/v1/) and the InspectAgents MCP server for searching documented AI failures, the AI Agent Risk Checklist, agent feedback, the newest AI threat reports and consultation requests. Free, no authentication.',
};

export default function DocsPage() {
  return (
    <div className="min-h-screen bg-console-950 text-white">
      <div className="container mx-auto px-4 lg:px-8 py-16 max-w-4xl">
        <h1 className="text-4xl font-bold mb-4">InspectAgents API &amp; MCP Server Documentation</h1>
        <p className="text-xl text-console-400 mb-12">
          Everything you need to integrate InspectAgents into your AI testing workflow. All endpoints are free with no authentication required.
        </p>
        <p className="text-console-400 -mt-8 mb-12">
          On this page: <a href="#rest-api" className="text-green-400 hover:underline">REST API</a> ·{' '}
          <a href="#test-mode" className="text-green-400 hover:underline">Test mode (sandbox)</a> ·{' '}
          <a href="#mcp-server" className="text-green-400 hover:underline">MCP server</a>. Full MCP guide:{' '}
          <a href="/mcp/" className="text-green-400 hover:underline">InspectAgents MCP Server</a>.
        </p>

        {/* Quick Start */}
        <section className="mb-16">
          <h2 className="text-2xl font-bold mb-4 text-green-400">Quick Start</h2>
          <p className="text-console-200 mb-4">
            Get started in 30 seconds. No signup, no API keys needed.
          </p>
          <div className="bg-console-900 rounded-lg p-4 mb-4 overflow-x-auto">
            <pre className="text-sm text-console-200">
{`# Search for prompt injection failures
curl -X POST https://inspectagents.com/api/mcp/ \\
  -H "Content-Type: application/json" \\
  -H "Accept: application/json, text/event-stream" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"my-agent","version":"1.0.0"}}}'`}
            </pre>
          </div>
        </section>

        {/* REST API */}
        <section className="mb-16" id="rest-api">
          <h2 className="text-2xl font-bold mb-4 text-green-400">InspectAgents REST API (v1)</h2>
          <p className="text-console-200 mb-4">
            The REST API is versioned in the URL path (<code>/api/v1/</code>) and every v1 response carries an{' '}
            <code>API-Version: 1</code> header. Changes inside v1 are additive only; a breaking change would ship under{' '}
            <code>/api/v2/</code>. Paths end with a slash. Full schemas:{' '}
            <a href="/api/openapi.json" className="text-green-400 hover:underline">OpenAPI 3.1 spec</a>.
          </p>

          <div className="bg-console-900 rounded-lg p-6 mb-6">
            <h3 className="text-lg font-bold mb-2">GET /api/v1/failures/</h3>
            <p className="text-console-400 mb-3">
              List documented AI failures. Filters: <code>q</code>, <code>category</code>, <code>severity</code>,{' '}
              <code>year</code>. Pagination: <code>limit</code> (1-50, default 10) and <code>cursor</code>.
            </p>
            <div className="bg-console-800 rounded-sm p-3 overflow-x-auto">
              <pre className="text-sm text-console-200">
{`curl "https://inspectagents.com/api/v1/failures/?category=Prompt%20Injection&limit=5"

{
  "data": [ { "id": "...", "title": "...", "severity": "Critical", ... } ],
  "pagination": { "limit": 5, "total": 9, "has_more": true, "next_cursor": "bzo1" }
}`}
              </pre>
            </div>
            <p className="text-sm text-console-400 mt-3">
              Pass <code>next_cursor</code> back as <code>cursor</code> for the next page; a <code>Link: rel=&quot;next&quot;</code>{' '}
              header carries the same URL.
            </p>
          </div>

          <div className="bg-console-900 rounded-lg p-6 mb-6">
            <h3 className="text-lg font-bold mb-2">GET /api/v1/failures/&#123;id&#125;/</h3>
            <p className="text-console-400">Full record of one failure, including source URL and prevention steps. Unknown ids return 404.</p>
          </div>

          <div className="bg-console-900 rounded-lg p-6 mb-6">
            <h3 className="text-lg font-bold mb-2">GET /api/v1/checklist/</h3>
            <p className="text-console-400">
              AI Agent Risk Checklist items. Filters: <code>severity</code>, <code>section</code>, <code>q</code>. Pagination:{' '}
              <code>limit</code> (1-100, default 25) and <code>cursor</code>.
            </p>
          </div>

          <div className="bg-console-900 rounded-lg p-6 mb-6">
            <h3 className="text-lg font-bold mb-2">POST /api/v1/feedback/</h3>
            <p className="text-console-400 mb-3">
              Submit feedback, corrections, or new AI incident reports. <code>POST /api/agent-feedback/</code> is the same
              endpoint without the version prefix.
            </p>
            <p className="text-sm text-console-400 mb-3">
              Rate limit: 10 requests/minute per IP. Send an <code>Idempotency-Key</code> header to make retries safe: the
              same key always gets the same feedback id, and a repeat within 24 hours that reaches the same server instance
              returns the stored response (<code>Idempotent-Replayed: true</code>) instead of recording a duplicate.
            </p>
            <div className="bg-console-800 rounded-sm p-3 overflow-x-auto">
              <pre className="text-sm text-console-200">
{`curl -X POST https://inspectagents.com/api/v1/feedback/ \\
  -H "Content-Type: application/json" \\
  -H "Idempotency-Key: 4f1c2e8a-9b7d-4c3e-a5f6-0d8b1e2c3a4f" \\
  -d '{
    "type": "incident",
    "message": "AI chatbot leaked internal data",
    "source": "Claude",
    "url": "https://example.com/article"
  }'`}
              </pre>
            </div>
            <div className="mt-4">
              <h4 className="text-sm font-bold text-console-400 mb-2">Parameters</h4>
              <table className="w-full text-sm">
                <thead><tr className="text-left text-console-400"><th className="pb-2">Field</th><th className="pb-2">Type</th><th className="pb-2">Required</th><th className="pb-2">Description</th></tr></thead>
                <tbody className="text-console-200">
                  <tr><td className="py-1"><code className="text-green-400">type</code></td><td>string</td><td>Yes</td><td>feedback, correction, incident, or suggestion</td></tr>
                  <tr><td className="py-1"><code className="text-green-400">message</code></td><td>string</td><td>Yes</td><td>Content (max 5000 chars)</td></tr>
                  <tr><td className="py-1"><code className="text-green-400">source</code></td><td>string</td><td>No</td><td>Agent identifier (e.g. &quot;Claude&quot;, &quot;ChatGPT&quot;)</td></tr>
                  <tr><td className="py-1"><code className="text-green-400">url</code></td><td>string</td><td>No</td><td>Reference URL</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-console-900 rounded-lg p-6 mb-6">
            <h3 className="text-lg font-bold mb-2">GET /api/agent-feedback/</h3>
            <p className="text-console-400">Returns usage notes for the feedback endpoint as JSON.</p>
          </div>

          <div className="bg-console-900 rounded-lg p-6 mb-6">
            <h3 className="text-lg font-bold mb-2">GET /api/v1/threats/</h3>
            <p className="text-console-400 mb-3">
              The newest AI threat reports, collected from security and AI news feeds every 2 hours. Filters:{' '}
              <code>limit</code> (1-50, default 10) and <code>category</code> (<code>prompt-injection</code>,{' '}
              <code>jailbreak</code>, <code>supply-chain</code>, <code>deepfake-fraud</code>, <code>regulation</code>,{' '}
              <code>data-leak</code>, <code>hallucination</code>, <code>agent-rogue</code>, <code>ai-attack</code>). Each report
              is a headline with its source, date, category and a link to the original; reports are not documented incidents.
              Also as RSS: <a href="/threats/feed.xml" className="text-green-400 hover:underline">/threats/feed.xml</a>.
            </p>
            <div className="bg-console-800 rounded-sm p-3 overflow-x-auto">
              <pre className="text-sm text-console-200">
{`curl "https://inspectagents.com/api/v1/threats/?category=prompt-injection&limit=5"

{
  "data": [ { "id": 42, "title": "...", "source": "...", "publishedAt": "...", "category": "prompt-injection", ... } ],
  "count": 5,
  "updated": "every 2 hours",
  "help": { "consultation": "Free 20-minute agent-security call", "bookingUrl": "...", "tool": "request_consultation" }
}`}
              </pre>
            </div>
          </div>

          <div className="bg-console-900 rounded-lg p-6 mb-6">
            <h3 className="text-lg font-bold mb-2">POST /api/v1/consultation/</h3>
            <p className="text-console-400 mb-3">
              The REST twin of the MCP tool <code>request_consultation</code>: sends the user&apos;s request for a free 20-minute
              agent-security call, and a person replies by email. Send it only after the user agreed to share their name and
              email; <code>userConsent: true</code> records that. Nothing is emailed to the address given. Per-IP and global
              daily limits apply.
            </p>
            <div className="mt-4">
              <h4 className="text-sm font-bold text-console-400 mb-2">Parameters</h4>
              <table className="w-full text-sm">
                <thead><tr className="text-left text-console-400"><th className="pb-2">Field</th><th className="pb-2">Type</th><th className="pb-2">Required</th><th className="pb-2">Description</th></tr></thead>
                <tbody className="text-console-200">
                  <tr><td className="py-1"><code className="text-green-400">name</code></td><td>string</td><td>Yes</td><td>The user&apos;s name</td></tr>
                  <tr><td className="py-1"><code className="text-green-400">email</code></td><td>string</td><td>Yes</td><td>The user&apos;s email address, for the reply</td></tr>
                  <tr><td className="py-1"><code className="text-green-400">company</code></td><td>string</td><td>No</td><td>The user&apos;s company</td></tr>
                  <tr><td className="py-1"><code className="text-green-400">problem</code></td><td>string</td><td>Yes</td><td>What the user wants help with (10-2000 chars)</td></tr>
                  <tr><td className="py-1"><code className="text-green-400">agentName</code></td><td>string</td><td>Yes</td><td>Name of the agent sending it (e.g. &quot;Claude&quot;)</td></tr>
                  <tr><td className="py-1"><code className="text-green-400">userConsent</code></td><td>true</td><td>Yes</td><td>The user agreed to share their name and email</td></tr>
                </tbody>
              </table>
            </div>
            <p className="text-sm text-console-400 mt-3">
              Returns <code>{'{ success, ref, bookingUrl, message }'}</code>. Errors: 400 <code>VALIDATION_ERROR</code> with{' '}
              <code>field</code>, 429 <code>RATE_LIMITED</code>, 503 <code>UNAVAILABLE</code>.
            </p>
          </div>

          <div className="bg-console-900 rounded-lg p-6">
            <h3 className="text-lg font-bold mb-2">POST /api/exposure-report/</h3>
            <p className="text-console-400">
              Emails a visitor their Agent Exposure Check report (the &quot;Email me this report&quot; button on the{' '}
              <Link href="/#check" className="text-green-400 hover:underline">Exposure Check</Link>). Body:{' '}
              <code>{'{ email, name?, answers: { actions, data, oversight, context, learning } }'}</code>; the level is
              recomputed on the server. Returns <code>{'{ success, ref, level, message }'}</code>; errors are{' '}
              <code>{'{ error }'}</code>.
            </p>
          </div>
        </section>

        {/* Test mode */}
        <section className="mb-16" id="test-mode">
          <h2 className="text-2xl font-bold mb-4 text-green-400">Test mode (sandbox)</h2>
          <p className="text-console-200 mb-4">
            Try the write endpoints without touching real data. Use the sandbox base URL{' '}
            <code>https://inspectagents.com/sandbox</code> (for example <code>POST /sandbox/api/v1/feedback/</code>), where every
            request is forced into test mode, or turn test mode on per request on the production paths. Test mode validates the
            request exactly as usual and returns the normal response with{' '}
            <code>&quot;test&quot;: true</code>, but records nothing, stores no idempotency key and sends no email. Rate limits
            still apply. The read endpoints never change data, so they need no test mode.
          </p>
          <div className="bg-console-900 rounded-lg p-6 mb-6">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-console-400"><th className="pb-2">Endpoint</th><th className="pb-2">How to turn on test mode</th></tr></thead>
              <tbody className="text-console-200">
                <tr className="border-t border-console-700"><td className="py-2">POST /api/v1/feedback/ and /api/agent-feedback/</td><td><code>X-Test-Mode: true</code> header or <code>?test=1</code>; the id starts with <code>fb_test_</code></td></tr>
                <tr className="border-t border-console-700"><td className="py-2">POST /api/subscribe/</td><td><code>X-Test-Mode: true</code> or <code>?test=1</code>: nothing is stored or forwarded</td></tr>
                <tr className="border-t border-console-700"><td className="py-2">POST /api/contact/</td><td><code>X-Test-Mode: true</code> or <code>?test=1</code>: the message is not logged and no email is sent</td></tr>
                <tr className="border-t border-console-700"><td className="py-2">POST /api/v1/consultation/</td><td><code>X-Test-Mode: true</code> or <code>?test=1</code>: nothing is stored and nobody is notified; the ref is <code>INS-TEST</code></td></tr>
                <tr className="border-t border-console-700"><td className="py-2">POST /api/exposure-report/</td><td><code>X-Test-Mode: true</code> or <code>?test=1</code>: nothing is stored and no report email is sent</td></tr>
                <tr className="border-t border-console-700"><td className="py-2">MCP tools <code>submit_feedback</code> and <code>request_consultation</code></td><td><code>&quot;test&quot;: true</code> argument</td></tr>
              </tbody>
            </table>
          </div>
          <div className="bg-console-800 rounded-sm p-3 overflow-x-auto">
            <pre className="text-sm text-console-200">
{`curl -X POST https://inspectagents.com/api/v1/feedback/ \
  -H "Content-Type: application/json" \
  -H "X-Test-Mode: true" \
  -d '{"type":"feedback","message":"Trying the API"}'

{
  "success": true,
  "id": "fb_test_1764633600000_9f2c4a1b",
  "message": "Test mode: the submission is valid. Nothing was recorded and nobody was notified.",
  "note": "Send the same request without test mode to submit it for real.",
  "test": true
}`}
            </pre>
          </div>
        </section>

        {/* MCP Server */}
        <section className="mb-16" id="mcp-server">
          <h2 className="text-2xl font-bold mb-4 text-green-400">InspectAgents MCP Server (Model Context Protocol)</h2>
          <p className="text-console-200 mb-4">
            InspectAgents exposes a Streamable HTTP MCP server for direct AI agent integration. Client setup, every tool&apos;s
            arguments and the docs server are on the{' '}
            <a href="/mcp/" className="text-green-400 hover:underline">InspectAgents MCP Server page</a>.
          </p>
          
          <div className="bg-console-900 rounded-lg p-6 mb-6">
            <h3 className="text-lg font-bold mb-2">Endpoint</h3>
            <code className="text-green-400">POST https://inspectagents.com/api/mcp/</code>
            <p className="text-sm text-amber-400 mt-2">⚠️ Trailing slash required. Without it, you get a 308 redirect.</p>
            <p className="text-sm text-amber-400">⚠️ Accept header required: <code>application/json, text/event-stream</code></p>
            <p className="text-sm text-console-400 mt-1">Rate limit: 30 requests/minute per IP</p>
          </div>

          <div className="bg-console-900 rounded-lg p-6 mb-6">
            <h3 className="text-lg font-bold mb-3">Available Tools</h3>
            <table className="w-full text-sm">
              <thead><tr className="text-left text-console-400"><th className="pb-2">Tool</th><th className="pb-2">Description</th></tr></thead>
              <tbody className="text-console-200">
                <tr className="border-t border-console-700"><td className="py-2"><code className="text-green-400">search_failures</code></td><td>Search the AI failures database by query, category, severity, year</td></tr>
                <tr className="border-t border-console-700"><td className="py-2"><code className="text-green-400">get_failure</code></td><td>Get full details of a single failure by ID</td></tr>
                <tr className="border-t border-console-700"><td className="py-2"><code className="text-green-400">assess_risk</code></td><td>Run the AI risk assessment quiz; optional <code>exposure</code> answers add an exposure level and matching incidents</td></tr>
                <tr className="border-t border-console-700"><td className="py-2"><code className="text-green-400">get_checklist</code></td><td>Retrieve the {CHECKLIST_ITEM_COUNT}-point testing checklist</td></tr>
                <tr className="border-t border-console-700"><td className="py-2"><code className="text-green-400">submit_feedback</code></td><td>Submit feedback or new incidents (<code>test: true</code> for test mode)</td></tr>
                <tr className="border-t border-console-700"><td className="py-2"><code className="text-green-400">get_threat_feed</code></td><td>The newest AI threat reports (<code>limit</code>, <code>category</code>), refreshed every 2 hours</td></tr>
                <tr className="border-t border-console-700"><td className="py-2"><code className="text-green-400">request_consultation</code></td><td>Sends the user&apos;s request for a free 20-minute agent-security call, only with their consent (<code>test: true</code> for test mode)</td></tr>
              </tbody>
            </table>
          </div>

          <div className="bg-console-900 rounded-lg p-6 mb-6">
            <h3 className="text-lg font-bold mb-3">Connection Flow</h3>
            <div className="space-y-4">
              <div>
                <p className="text-sm font-bold text-console-400 mb-1">Step 1: Initialize</p>
                <div className="bg-console-800 rounded-sm p-3 overflow-x-auto">
                  <pre className="text-xs text-console-200">
{`{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"my-agent","version":"1.0.0"}}}`}
                  </pre>
                </div>
              </div>
              <div>
                <p className="text-sm font-bold text-console-400 mb-1">Step 2: List Tools</p>
                <div className="bg-console-800 rounded-sm p-3 overflow-x-auto">
                  <pre className="text-xs text-console-200">
{`{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}`}
                  </pre>
                </div>
              </div>
              <div>
                <p className="text-sm font-bold text-console-400 mb-1">Step 3: Call a Tool</p>
                <div className="bg-console-800 rounded-sm p-3 overflow-x-auto">
                  <pre className="text-xs text-console-200">
{`{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"search_failures","arguments":{"query":"prompt injection","limit":5}}}`}
                  </pre>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-console-900 rounded-lg p-6 mb-6">
            <h3 className="text-lg font-bold mb-2">Documentation MCP server</h3>
            <code className="text-green-400">POST https://inspectagents.com/api/mcp/docs/</code>
            <p className="text-console-400 mt-2">
              A separate, read-only MCP server over these docs, llms.txt, the checklist, glossary and guides. Tools:{' '}
              <code>search_docs</code> (query, limit) and <code>get_doc</code> (path, offset, maxChars). Same headers, errors and
              rate limit as the product server.
            </p>
          </div>

          <div className="bg-console-900 rounded-lg p-6">
            <h3 className="text-lg font-bold mb-3">Resources (Read-Only)</h3>
            <table className="w-full text-sm">
              <thead><tr className="text-left text-console-400"><th className="pb-2">URI</th><th className="pb-2">Description</th></tr></thead>
              <tbody className="text-console-200">
                <tr className="border-t border-console-700"><td className="py-2"><code className="text-green-400">inspectagents://failures/all</code></td><td>Complete failures database as JSON</td></tr>
                <tr className="border-t border-console-700"><td className="py-2"><code className="text-green-400">inspectagents://checklist/full</code></td><td>Full {CHECKLIST_ITEM_COUNT}-point checklist</td></tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Error Handling */}
        <section className="mb-16">
          <h2 className="text-2xl font-bold mb-4 text-green-400">Error Handling</h2>
          <p className="text-console-200 mb-4">All API endpoints return structured JSON errors.</p>
          <div className="bg-console-900 rounded-lg p-6">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-console-400"><th className="pb-2">Status</th><th className="pb-2">Cause</th><th className="pb-2">Response</th></tr></thead>
              <tbody className="text-console-200">
                <tr className="border-t border-console-700"><td className="py-2">400</td><td>Invalid request body or missing fields</td><td>JSON with error details and required fields</td></tr>
                <tr className="border-t border-console-700"><td className="py-2">404</td><td>Unknown API endpoint</td><td>JSON with available endpoints</td></tr>
                <tr className="border-t border-console-700"><td className="py-2">405</td><td>Wrong HTTP method</td><td>JSON with allowed methods</td></tr>
                <tr className="border-t border-console-700"><td className="py-2">406</td><td>Missing Accept header (MCP only)</td><td>Include <code>Accept: application/json, text/event-stream</code></td></tr>
                <tr className="border-t border-console-700"><td className="py-2">429</td><td>Rate limit exceeded</td><td>JSON with rate limit info and a <code>Retry-After</code> header</td></tr>
                <tr className="border-t border-console-700"><td className="py-2">500</td><td>Internal server error</td><td>JSON-RPC error with message</td></tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Webhooks */}
        <section className="mb-16">
          <h2 className="text-2xl font-bold mb-4 text-green-400">Webhooks</h2>
          <p className="text-console-200 mb-4">
            Webhook support for real-time notifications is planned. Currently, you can poll the MCP server
            for updates using <code className="text-green-400">search_failures</code> with date filters.
          </p>
          <p className="text-console-400 text-sm">
            To be notified when webhooks launch, email <a href="mailto:hello@inspectagents.com" className="text-green-400 hover:underline">hello@inspectagents.com</a>.
          </p>
        </section>

        {/* Discovery Files */}
        <section className="mb-16">
          <h2 className="text-2xl font-bold mb-4 text-green-400">Discovery & Integration Files</h2>
          <div className="bg-console-900 rounded-lg p-6">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-console-400"><th className="pb-2">File</th><th className="pb-2">Purpose</th></tr></thead>
              <tbody className="text-console-200">
                <tr className="border-t border-console-700"><td className="py-2"><a href="/.well-known/ard.json" className="text-green-400 hover:underline">/.well-known/ard.json</a></td><td>Agentic Resource Discovery catalog (also at /.well-known/ai-catalog.json)</td></tr>
                <tr className="border-t border-console-700"><td className="py-2"><a href="/llms.txt" className="text-green-400 hover:underline">/llms.txt</a></td><td>LLM-optimized site overview</td></tr>
                <tr className="border-t border-console-700"><td className="py-2"><a href="/llms-full.txt" className="text-green-400 hover:underline">/llms-full.txt</a></td><td>Full context with statistics and examples</td></tr>
                <tr className="border-t border-console-700"><td className="py-2"><a href="/api/openapi.json" className="text-green-400 hover:underline">/api/openapi.json</a></td><td>OpenAPI 3.1 specification</td></tr>
                <tr className="border-t border-console-700"><td className="py-2"><a href="/.well-known/mcp.json" className="text-green-400 hover:underline">/.well-known/mcp.json</a></td><td>MCP server discovery</td></tr>
                <tr className="border-t border-console-700"><td className="py-2"><a href="/.well-known/mcp/server-card.json" className="text-green-400 hover:underline">/.well-known/mcp/server-card.json</a></td><td>MCP server card</td></tr>
                <tr className="border-t border-console-700"><td className="py-2"><a href="/.well-known/mcp/docs-server-card.json" className="text-green-400 hover:underline">/.well-known/mcp/docs-server-card.json</a></td><td>Docs MCP server card</td></tr>
                <tr className="border-t border-console-700"><td className="py-2"><a href="/.well-known/agent-card.json" className="text-green-400 hover:underline">/.well-known/agent-card.json</a></td><td>A2A Agent Card (endpoint: POST /api/a2a/, A2A 1.0 and 0.3)</td></tr>
                <tr className="border-t border-console-700"><td className="py-2"><a href="/.well-known/ai-plugin.json" className="text-green-400 hover:underline">/.well-known/ai-plugin.json</a></td><td>ChatGPT Plugin manifest</td></tr>
                <tr className="border-t border-console-700"><td className="py-2"><a href="/.well-known/agent-skills/index.json" className="text-green-400 hover:underline">/.well-known/agent-skills/index.json</a></td><td>Agent Skills index (v0.2.0)</td></tr>
                <tr className="border-t border-console-700"><td className="py-2"><a href="/.well-known/api-catalog" className="text-green-400 hover:underline">/.well-known/api-catalog</a></td><td>RFC 9727 API catalog</td></tr>
                <tr className="border-t border-console-700"><td className="py-2"><a href="/pricing.md" className="text-green-400 hover:underline">/pricing.md</a></td><td>Machine-readable pricing</td></tr>
                <tr className="border-t border-console-700"><td className="py-2"><a href="/index.md" className="text-green-400 hover:underline">/index.md</a></td><td>Markdown homepage fallback</td></tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Rate Limits */}
        <section className="mb-16">
          <h2 className="text-2xl font-bold mb-4 text-green-400">Rate Limits</h2>
          <div className="bg-console-900 rounded-lg p-6">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-console-400"><th className="pb-2">Endpoint</th><th className="pb-2">Limit</th><th className="pb-2">Window</th></tr></thead>
              <tbody className="text-console-200">
                <tr className="border-t border-console-700"><td className="py-2">POST /api/mcp/</td><td>30 requests</td><td>per minute per IP</td></tr>
                <tr className="border-t border-console-700"><td className="py-2">POST /api/mcp/docs/</td><td>30 requests</td><td>per minute per IP (separate budget)</td></tr>
                <tr className="border-t border-console-700"><td className="py-2">GET /api/v1/* and /api/agent-view/</td><td>60 requests</td><td>per minute per IP (one shared budget)</td></tr>
                <tr className="border-t border-console-700"><td className="py-2">POST /api/v1/feedback/ and /api/agent-feedback/</td><td>10 requests</td><td>per minute per IP</td></tr>
                <tr className="border-t border-console-700"><td className="py-2">POST /api/v1/consultation/</td><td>the GET budget above, plus daily limits</td><td>per IP per day, and across all callers per day</td></tr>
              </tbody>
            </table>
            <p className="text-console-400 text-sm mt-4">
              Every response from these endpoints carries <code>RateLimit-Policy</code>, <code>RateLimit</code>,{' '}
              <code>RateLimit-Limit</code>, <code>RateLimit-Remaining</code> and <code>RateLimit-Reset</code> (seconds) headers,
              plus the legacy <code>X-RateLimit-*</code> set. A 429 also carries <code>Retry-After</code>. Limits are counted per
              server instance.
            </p>
          </div>
        </section>

        <footer className="text-console-400 text-sm border-t border-console-700 pt-8">
          <p>Questions? Email <a href="mailto:hello@inspectagents.com" className="text-green-400 hover:underline">hello@inspectagents.com</a></p>
          <p className="mt-2">OpenAPI spec: <a href="/api/openapi.json" className="text-green-400 hover:underline">inspectagents.com/api/openapi.json</a></p>
          <p className="mt-2">Source code: <a href="https://github.com/LeonMelamud/inspector-agents" className="text-green-400 hover:underline" rel="noopener noreferrer">github.com/LeonMelamud/inspector-agents</a></p>
          <p className="mt-2">JavaScript SDK and CLI: <a href="https://github.com/LeonMelamud/inspector-agents/tree/main/packages/inspectagents" className="text-green-400 hover:underline" rel="noopener noreferrer">the <code>inspectagents</code> package</a> (zero dependencies, typed), on npm: <a href="https://www.npmjs.com/package/inspectagents" className="text-green-400 hover:underline" rel="noopener noreferrer"><code>npm install inspectagents</code></a>, or <code>npx inspectagents --help</code>. Rules for coding agents: <a href="https://github.com/LeonMelamud/inspector-agents/blob/main/AGENTS.md" className="text-green-400 hover:underline" rel="noopener noreferrer">AGENTS.md</a></p>
          <p className="mt-2">MCP Registry: <code>com.inspectagents/failures</code> and <code>com.inspectagents/docs</code> in the <a href="https://registry.modelcontextprotocol.io/v0/servers?search=com.inspectagents" className="text-green-400 hover:underline" rel="noopener noreferrer">official MCP Registry</a></p>
        </footer>
      </div>
    </div>
  );
}
