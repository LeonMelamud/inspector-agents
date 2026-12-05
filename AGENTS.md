# AGENTS.md — InspectAgents WebMCP & API Reference

> **For AI agents and developers.** This file documents every API endpoint
> and the WebMCP (Model Context Protocol) server on inspectagents.com.
> Updated: December 2026

---

## Quick Start — Connect via WebMCP

InspectAgents exposes a **Streamable HTTP MCP server** that gives AI agents
programmatic access to the full AI safety knowledge base.

### Endpoint

```
POST https://inspectagents.com/api/mcp/
```

### Required Headers (MUST include both)

```
Content-Type: application/json
Accept: application/json, text/event-stream
```

> **Without the `Accept` header → 406 Not Acceptable.**
> **Without the trailing slash → 308 redirect (breaks most POST clients).**

### Step 1: Initialize

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "initialize",
  "params": {
    "protocolVersion": "2025-03-26",
    "capabilities": {},
    "clientInfo": { "name": "your-agent", "version": "1.0.0" }
  }
}
```

### Step 2: List Tools

```json
{ "jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {} }
```

### Step 3: Call a Tool

```json
{
  "jsonrpc": "2.0",
  "id": 3,
  "method": "tools/call",
  "params": {
    "name": "search_failures",
    "arguments": { "query": "prompt injection", "limit": 5 }
  }
}
```

### curl Example (copy-paste ready)

```bash
curl -X POST https://inspectagents.com/api/mcp/ \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"my-agent","version":"1.0.0"}}}'
```

---

## MCP Tools

### 1. `search_failures`

Search and filter the AI failures database.

| Parameter  | Type   | Required | Description |
|-----------|--------|----------|-------------|
| `query`   | string | No       | Free-text search across title, company, description, impact |
| `category`| enum   | No       | `Hallucination`, `Prompt Injection`, `Security`, `Bias`, `Jailbreak`, `Misinformation`, `Privacy`, `Safety` |
| `severity`| enum   | No       | `Low`, `Medium`, `High`, `Critical` |
| `year`    | int    | No       | Filter by year (e.g. 2024) |
| `limit`   | int    | No       | 1–50, default 10 |

**Returns:** `{ total, returned, failures: [{ id, title, company, date, category, severity, description, impact, cost, prevention }] }`

### 2. `get_failure`

Get full details of a single failure by ID.

| Parameter | Type   | Required | Description |
|----------|--------|----------|-------------|
| `id`     | string | Yes      | Failure ID (e.g. `"chevrolet-car-sale"`) |

**Returns:** Full failure record including `source`, `sourceUrl`, and `prevention` array.
**On invalid ID:** Returns `{ error, available_ids }` with `isError: true`.

### 3. `assess_risk`

Run the AI risk assessment quiz programmatically.

| Parameter       | Type     | Required | Description |
|----------------|----------|----------|-------------|
| `currentlyUsing`| enum    | Yes      | `"yes"` (production), `"planning"`, `"no"` (researching) |
| `biggestFears`  | string[] | Yes     | 1+ of: `"hallucinations"`, `"security"`, `"reputation"`, `"cost"`, `"dontKnow"` |
| `exposure`      | object   | No      | The five Agent Exposure Check answers: `actions` (`answer`/`read`/`write`/`spend`), `data` (`public`/`personal`/`secrets`), `oversight` (`approve`/`spot`/`none`), `context` (`fixed`/`rag`/`web`), `learning` (`no`/`reviewed`/`auto`) |

**Returns:** `{ riskLevel, riskLabel, summary, recommendations[], nextSteps: { checklist, failures, guide }, help }`, plus
`exposure: { level (low/elevated/high/critical), score, max: 13, trifecta, drivers[], incidents: [{ id, company, year, tldr }] }`
when `exposure` was given. Scoring is shared with the homepage check (`src/lib/exposure.ts`, incidents from `src/lib/exposure-data.ts`).

### 4. `get_checklist`

Retrieve the 67-point AI Agent Risk Checklist.

| Parameter  | Type   | Required | Description |
|-----------|--------|----------|-------------|
| `severity`| enum   | No       | `"critical"`, `"high"`, `"medium"` |
| `section` | string | No       | Section name (e.g. `"Hallucination"`, `"Prompt Injection"`) |
| `query`   | string | No       | Free-text search across item names and descriptions |

**Returns (no filters):** `{ total: 67, sections: [{ title, subtitle, count, items }] }`
**Returns (with filters):** `{ total, filters, items: [{ name, description, severity }] }`

### 5. `submit_feedback`

Submit feedback, corrections, or new AI incident reports.

| Parameter | Type   | Required | Description |
|----------|--------|----------|-------------|
| `type`   | enum   | Yes      | `"feedback"`, `"correction"`, `"incident"`, `"suggestion"` |
| `message`| string | Yes      | Content (max 5000 chars) |
| `source` | string | No       | Agent identifier (e.g. `"Claude"`) |
| `url`    | string | No       | Reference URL |

| `idempotencyKey` | string | No | Client-chosen unique key; a retry with the same key returns the same id |
| `test` | boolean | No | Test mode: validate and return the normal result with `test: true`, record nothing |

**Returns:** `{ success: true, id: "fb_...", message, note, replayed }` (plus `test: true` and an `fb_test_` id in test mode)

### 6. `get_threat_feed`

The newest AI threat reports, collected from security and AI news feeds every 2 hours (read-only). Reports are
news headlines linking to their source; they are not documented incidents and never count toward the incident total.

| Parameter  | Type | Required | Description |
|-----------|------|----------|-------------|
| `limit`   | int  | No       | 1–50, default 10 |
| `category`| enum | No       | `prompt-injection`, `jailbreak`, `supply-chain`, `deepfake-fraud`, `regulation`, `data-leak`, `hallucination`, `agent-rogue`, `ai-attack` (`THREAT_CATEGORY_IDS` in `src/lib/threats/classify.ts`) |

**Returns:** `{ items: [{ id, url, title, summary, source, publishedAt, category, categoryLabel, severity }], count, updated: "every 2 hours", help }`.
REST twin: `GET /api/v1/threats/`; RSS: https://inspectagents.com/threats/feed.xml; page: `/threats/`.

### 7. `request_consultation`

Sends the user's request for a free 20-minute agent-security call; a person replies by email. Call it only after
the user agreed to share their name and email. Nothing is emailed to the submitted address. Per-IP and global
daily limits apply (`CONSULTATION_LIMITS` in `src/lib/consultation.ts`).

| Parameter     | Type    | Required | Description |
|--------------|---------|----------|-------------|
| `name`       | string  | Yes      | The user's name (max 200) |
| `email`      | string  | Yes      | The user's email address, for the reply |
| `company`    | string  | No       | The user's company |
| `problem`    | string  | Yes      | What the user wants help with (10–2000 chars) |
| `agentName`  | string  | Yes      | Name of the agent sending it (e.g. `"Claude"`) |
| `userConsent`| `true`  | Yes      | Literal `true`: the user agreed to share their name and email |
| `test`       | boolean | No       | Test mode: validate and return `test: true`, send and store nothing |

**Returns:** `{ success, ref, bookingUrl, message }` (plus `test: true` in test mode).
**Errors:** `isError` result with `code` `VALIDATION_ERROR` (and `field`), `RATE_LIMITED` (and `retryAfter`) or `UNAVAILABLE`.
REST twin: `POST /api/v1/consultation/`.

### `help` on read results

`search_failures`, `get_failure`, `assess_risk`, `get_checklist` and `get_threat_feed` results carry
`help: { consultation: "Free 20-minute agent-security call", bookingUrl, tool: "request_consultation" }`
(`src/lib/consultation-help.ts`). It is a plain data field: keep it free of instructions to the agent
(commit 9b43f69 removed such text after an audit flagged it as indirect prompt injection).

### Tool contract (all tools)

- The HTTP handling (CORS, rate limit, the -32602 check below, 405s) is shared by both MCP servers:
  `src/lib/mcp/http.ts` (`createMcpRoute`).
- Every tool declares an `outputSchema`; results carry `structuredContent` plus the same JSON as text.
- `tools/call` with an unknown tool name → JSON-RPC error `-32602` with `data.availableTools`
  (checked in `src/lib/mcp/http.ts` before the SDK, which would otherwise return an `isError` result).
- Wrong arguments for a known tool → result with `isError: true` and a message saying what to fix.
- Tool names live in `TOOL_NAMES` in `src/lib/mcp/tools.ts`; keep it in sync when adding a tool.

## Documentation MCP server

A second, read-only MCP server for the docs: `POST https://inspectagents.com/api/mcp/docs/` (same headers,
own 30/min limit). Server: `src/lib/mcp/docs-server.ts` (`DOCS_TOOL_NAMES`); corpus and search:
`src/lib/mcp/docs.ts` (`DOC_PATHS`). Pages come from `src/lib/markdown/page-markdown.ts` (the same code as the
Markdown twins) and the static `index.md`, `llms.txt`, `llms-full.txt` are fetched from the request origin, so
nothing is copied. Keep it to 3 tools or fewer (a docs server scores on focus).

| Tool | Parameters | Returns |
|------|-----------|---------|
| `search_docs` | `query` (required), `limit` 1-20 (default 5) | `{ query, total, returned, results: [{ path, url, title, section, snippet, score }] }` |
| `get_doc` | `path` (required; path or inspectagents.com URL), `offset`, `maxChars` 1000-100000 | `{ path, url, title, description, markdown, totalChars, offset, nextOffset }`; unknown path → `isError` with `available_paths` |

Discovery: `mcpServers["inspectagents-docs"]` in `mcp.json`, `/.well-known/mcp/docs-server-card.json`,
`urn:air:inspectagents.com:mcp:mcp-1` in `ard.json` and `ai-catalog.json`. Human guide: `/mcp/` (`src/app/mcp/page.tsx`).

---

## Test mode (sandbox)

Write endpoints have a test mode on the production server (there is no separate sandbox host):

| Surface | Turn on | Skipped |
|---------|---------|---------|
| `POST /api/v1/feedback/`, `/api/agent-feedback/` | `X-Test-Mode: true` (or `1`) header, or `?test=1` | the `Agent feedback received` log record and the idempotency entry; id is `fb_test_...` |
| `POST /api/subscribe/` | same | Resend contact and welcome email |
| `POST /api/contact/` | same | the submission log line and the confirmation email |
| `POST /api/v1/consultation/` | same | the stored lead and the owner notification; ref is `INS-TEST` |
| `POST /api/exposure-report/` | same | the stored lead and the report email |
| MCP `submit_feedback` | `"test": true` argument | as REST feedback |
| MCP `request_consultation` | `"test": true` argument | as REST consultation |

Input is validated exactly as for a real call; the response has the usual shape plus `"test": true`
(REST also sends `X-Test-Mode: true`). Rate limits still apply. Code: `src/lib/test-mode.ts`,
`recordFeedback(..., { test })` in `src/lib/feedback.ts`. A test call never stores its idempotency key,
so a later real call with the same key is still recorded.

---

## MCP Resources

Read-only data that clients can browse via `resources/list` and `resources/read`.

| Resource URI                    | Description |
|--------------------------------|-------------|
| `inspectagents://failures/all` | Complete failures database as JSON |
| `inspectagents://checklist/full` | Full 67-point checklist with 10 sections |
| `ui://inspectagents/overview` | MCP Apps HTML overview for agent UI surfaces (`text/html;profile=mcp-app`) |

### Read a Resource

```json
{
  "jsonrpc": "2.0",
  "id": 4,
  "method": "resources/read",
  "params": { "uri": "inspectagents://failures/all" }
}
```

---

## SDK and CLI

`packages/inspectagents` is the `inspectagents` JavaScript SDK and command line for the REST API
(zero dependencies, types included, Node 18+ and browsers), published on npm as [`inspectagents`](https://www.npmjs.com/package/inspectagents):

```js
import { InspectAgents } from 'inspectagents';
const { data } = await new InspectAgents().listFailures({ q: 'prompt injection', severity: 'High' });
```

CLI: `inspectagents search "prompt injection"`, `inspectagents failure <id>`, `inspectagents checklist --severity critical`,
`inspectagents feedback "<report>" --type incident --test`. Tests: `cd packages/inspectagents && npm test`.

The ChatGPT plugin package is `distribution/chatgpt-plugin/` (zip its contents and upload at platform.openai.com/plugins;
the listing's terms and privacy URLs must name the same publisher as the developer identity, Leon Melamud).

The MCP Registry entries `com.inspectagents/failures` and `com.inspectagents/docs` live in `mcp-registry/`;
publish a change with `mcp-publisher publish mcp-registry/<name>.server.json` after bumping its `version`.
The registry verifies the domain with the Ed25519 public key in `public/.well-known/mcp-registry-auth`
(the private key is Leon's and never in the repo). Both servers are also claimed on mcptry.com
(2026-12-04) through `public/.well-known/mcptry-verify.txt`, one `mcptry-verify=…` line per server: keep
the lines while the listings exist.

## REST API Endpoints

The REST API is versioned in the path (`/api/v1/`); v1 responses carry `API-Version: 1`.
Changes inside v1 must stay additive; a breaking change goes to `/api/v2/`.
All rate-limited routes send `RateLimit-*` headers on every response (`src/lib/ratelimit.ts`).
Helpers: `src/lib/api-v1.ts` (errors, pagination, read limiter), `src/lib/feedback.ts`, `src/lib/idempotency.ts`.

| Endpoint | Notes |
|----------|-------|
| `GET /api/v1/failures/` | `q`, `category`, `severity`, `year`, `limit` (1-50), `cursor` → `{ data, pagination }` + `Link: rel="next"` |
| `GET /api/v1/failures/{id}/` | One record; 404 JSON for unknown ids |
| `GET /api/v1/checklist/` | `severity`, `section`, `q`, `limit` (1-100), `cursor` |
| `POST /api/v1/feedback/` | Same handler as `/api/agent-feedback/`; 10/min per IP; `Idempotency-Key` |
| `GET /api/v1/threats/` | `limit` (1-50, default 10), `category` → `{ data, count, updated, help }`; read budget |
| `POST /api/v1/consultation/` | REST twin of `request_consultation`; body `{ name, email, company?, problem, agentName, userConsent: true }` → `{ success, ref, bookingUrl, message }`; 400 `VALIDATION_ERROR` with `field`, 429 `RATE_LIMITED`, 503 `UNAVAILABLE`; test mode |

Idempotency: the feedback id is derived from the key (same id on every instance); an
in-memory cache replays the stored response for 24 h on the same instance and answers 422
when a key is reused with a different body. There is no shared store.

### NLWeb `/ask`

`POST /ask` (NLWeb v0.55, `src/lib/nlweb/ask.ts`, route `src/app/api/nlweb/ask/route.ts`) searches the
failures database with `{"query":{"text":"..."}}` and returns `_meta` + schema.org `results`; failures
(`NO_RESULTS`, `INVALID_QUERY`, `UNSUPPORTED_MODE`/`_FORMAT`) come back with HTTP 200. `prefer.streaming: true`
(or `Accept: text/event-stream`) returns SSE `start` / `result` / `complete`. Retrieval only: there is no
model, so `summarize` mode is refused. `GET /ask?query=` works too; 60/min per IP.

`/ask` 308s to `/ask/` (Next's trailing-slash redirect keeps the method and body), which middleware
rewrites to the route.

### POST `/api/agent-feedback/`

Unversioned alias of `POST /api/v1/feedback/` (non-MCP alternative).

```json
{
  "type": "feedback|correction|incident|suggestion",
  "message": "Your feedback here (max 5000 chars)",
  "source": "Claude",
  "url": "https://example.com/reference"
}
```

**Response:** `200` with `{ success, id, message }`

### POST `/api/exposure-report/`

"Email me this report" on the Exposure Check (`/#check`). Body `{ email, name?, answers: { actions, data, oversight,
context, learning } }`; the level is recomputed on the server and the report is emailed to the visitor. Returns
`{ success, ref, level, message }`; errors are `{ error }` (unversioned route, no `code`). Test mode: `X-Test-Mode: true`
or `?test=1` (no `ref`, nothing stored, no email).

### GET `/api/agent-feedback`

Returns self-documenting API docs for the feedback endpoint.

### POST `/api/subscribe`

Email list subscription. An optional `Idempotency-Key` header is passed to Resend, which drops a
repeated welcome email with the same key for 24 hours. Supports two modes:

1. **Quiz signup:** `{ email, quizAnswers: { currentUsage, biggestFears }, riskLevel }`
2. **Waitlist signup:** `{ email, source: "feature-name" }`

---

## Discovery Files

| File | URL | Purpose |
|------|-----|---------|
| `robots.txt` | https://inspectagents.com/robots.txt | MCP endpoint + headers documented in comments |
| `llms.txt` | https://inspectagents.com/llms.txt | Structured site overview for AI assistants |
| `llms-full.txt` | https://inspectagents.com/llms-full.txt | Full context with stats, FAQ, curl examples |
| `threats/feed.xml` | https://inspectagents.com/threats/feed.xml | RSS of the AI threat reports (same data as `get_threat_feed`) |
| `mcp.json` | https://inspectagents.com/.well-known/mcp.json | MCP server discovery (URL, required headers, tools; both servers under `mcpServers`) |
| `mcp/server-card.json`, `mcp/docs-server-card.json` | https://inspectagents.com/.well-known/mcp/ | Server cards for the product and docs MCP servers |
| `openapi.json` | https://inspectagents.com/api/openapi.json | OpenAPI 3.1 spec for REST + MCP endpoints |
| `ard.json` | https://inspectagents.com/.well-known/ard.json | Agentic Resource Discovery catalog (copy without trustManifest at `ai-catalog.json`) |
| `agent-skills/index.json` | https://inspectagents.com/.well-known/agent-skills/index.json | Skills index v0.2.0; `digest` = sha256 of each skill file, recompute after editing one |
| `<page>.md` | e.g. https://inspectagents.com/about.md | Markdown twin of any page (`src/app/api/markdown/`, routed by `src/middleware.ts`) |
| `sitemap.xml` | https://inspectagents.com/sitemap.xml | XML sitemap for crawlers |
| `mcp-registry-auth` | https://inspectagents.com/.well-known/mcp-registry-auth | MCP Registry domain proof (Ed25519 public key) for `com.inspectagents/*` |
| `mcptry-verify.txt` | https://inspectagents.com/.well-known/mcptry-verify.txt | mcptry.com maintainer claims, one line per server |

### HTML Meta Tags (in `<head>`)

```
ai:mcp_server = https://inspectagents.com/api/mcp/
ai:mcp_transport = streamable-http
ai:mcp_required_accept = application/json, text/event-stream
ai:mcp_discovery = https://inspectagents.com/.well-known/mcp.json
ai:llms_txt = https://inspectagents.com/llms.txt
ai:feedback_url = https://inspectagents.com/api/agent-feedback
```

---

Agent Plugin (agent-plugins.org 1.0): `plugin.json` + `mcp.json` at the repo root list the two remote
MCP servers. Keep `mcp.json` in step with the server URLs.

## WebMCP (in-browser tools)

`src/components/ModelContextTools.tsx` registers the seven tools on `document.modelContext`
(fallback `navigator.modelContext`). Each `execute` calls `/api/mcp/`. Keep the definitions
literal (no loops or computed names) so they stay readable in the bundle.
WebMCP names are independent of MCP tool names and lead with a verb: the risk tool is registered as
`get_risk_assessment` and calls the MCP tool `assess_risk`, and `create_feedback_report` calls `submit_feedback` (renaming that would break MCP clients).
`get_threat_feed` and `request_consultation` already lead with a verb, so they keep their MCP names.
`public/webmcp.js` + `WebMCPTools.tsx` is the separate third-party chat widget.

## Markdown for agents

Pages are served as Markdown for `<page>.md`, for `Accept: text/markdown`, and for
ChatGPT-User / Claude-User / Perplexity-User requests that do not ask for HTML. Unknown paths
get a Markdown 404. New pages must be added to `src/lib/site-routes.ts`
(`node --test tests/site-checks.test.mjs` catches a missing one).

## Common Mistakes

| Mistake | Symptom | Fix |
|---------|---------|-----|
| URL without trailing slash (`/api/mcp`) | 308 redirect, empty body | Always use `/api/mcp/` |
| Missing `Accept` header | 406 Not Acceptable | Add `Accept: application/json, text/event-stream` |
| Using GET instead of POST | 405 Method Not Allowed | MCP uses POST for all JSON-RPC calls |
| Forgetting `initialize` first | Error or unexpected behavior | Always send `initialize` before other methods |

---

## Sanity Tests

Integration tests that call the live endpoint are in `tests/mcp-sanity.test.mjs`.

```bash
node --test tests/mcp-sanity.test.mjs
# against a local server (the MCP limit is 30 requests/min, so restart between runs):
MCP_URL=http://localhost:3100/api/mcp/ node --test tests/mcp-sanity.test.mjs
# offline consistency checks (routes, skill digests, ARD catalog, MCP discovery):
node --test tests/site-checks.test.mjs
# NLWeb /ask:
SITE_URL=http://localhost:3100 node --test tests/nlweb-ask.test.mjs
# docs MCP server and REST test mode (default: production; own rate-limit budgets):
MCP_URL=http://localhost:3100/api/mcp/ node --test tests/docs-mcp.test.mjs tests/test-mode.test.mjs
```

The sanity test's `submit_feedback` and `request_consultation` calls run in test mode, so test runs record and send nothing.

Covers: initialize, tools/list, all 7 tool calls, resources/list, resources/read,
error handling, CORS, 406/405 rejection, and discovery file validation.

---

## Adding a New API or MCP Tool

When you add a new endpoint or MCP tool, update these files:

1. **Implementation:**
   - MCP tool → `src/lib/mcp/tools.ts` (register in `registerTools()`); docs-server tool →
     `src/lib/mcp/docs-server.ts` (add to `DOCS_TOOL_NAMES`)
   - MCP resource → `src/lib/mcp/resources.ts` (register in `registerResources()`)
   - REST endpoint → `src/app/api/v1/<name>/route.ts` (use `src/lib/api-v1.ts`)
   - WebMCP → add a literal `registerTool({...})` in `src/components/ModelContextTools.tsx`

2. **Documentation (update all):**
   - `AGENTS.md` (this file) — add to the tools/endpoints table
   - `public/llms.txt` — add to MCP tools list
   - `public/llms-full.txt` — add to tools table + examples
   - `public/.well-known/mcp.json` — add to `tools` array
   - `public/api/openapi.json` — add path + schema (typed parameters and responses)
   - `src/lib/mcp/tools.ts` — add the name to `TOOL_NAMES` and an `outputSchema`
   - `src/app/layout.tsx` — update the `ai:*` meta tags
   - `src/app/mcp/page.tsx` and `src/app/docs/page.tsx` — the human-readable MCP and API docs
   - a write endpoint also gets a test mode (`isTestModeRequest` in `src/lib/test-mode.ts`)

3. **Testing:**
   - `tests/mcp-sanity.test.mjs` — add test case for the new tool
  - Update tool count assertions (currently expects 7 tools, 3 resources)

4. **Verification checklist:**
   - [ ] Tool/endpoint works locally (`npm run dev`)
   - [ ] `node --test tests/mcp-sanity.test.mjs` passes against production
   - [ ] All discovery files reference the new tool
   - [ ] AGENTS.md is updated with parameter table
