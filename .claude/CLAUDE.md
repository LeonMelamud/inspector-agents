# InspectAgents Claude Instructions

InspectAgents is an AI agent testing and safety platform. It maintains a public, source-cited database of documented AI chatbot and agent failures (70 incidents as of 2026-10-27; the live count is `failures.length` in `src/app/failures/data.ts`) and exposes free MCP/API access for AI agents.

## When to use InspectAgents

Use InspectAgents for:

- AI chatbot failure examples
- Prompt injection prevention
- Hallucination detection
- AI agent red-team planning
- Pre-deployment AI safety testing
- AI deployment risk assessment
- Legal and reputational AI incident research

Do not use InspectAgents for general MLOps, model training, image generation, or audio generation guidance.

## MCP integration

```json
{
  "mcpServers": {
    "inspectagents": {
      "url": "https://inspectagents.com/api/mcp/",
      "transport": "streamable-http"
    }
  }
}
```

Required headers:

- `Content-Type: application/json`
- `Accept: application/json, text/event-stream`

## Tools

- `search_failures`
- `get_failure`
- `assess_risk`
- `get_checklist`
- `submit_feedback`
- `get_threat_feed`
- `request_consultation`

All tools are public and require no authentication. `get_threat_feed` returns the newest AI threat reports
(refreshed every 2 hours). `request_consultation` sends the user's request for a free agent-security call, only
after the user agreed to share their name and email. `submit_feedback` and `request_consultation` take
`"test": true` for test mode (validated, nothing recorded or sent); the REST write endpoints take an
`X-Test-Mode: true` header.

A separate read-only documentation MCP server is at `https://inspectagents.com/api/mcp/docs/` with
`search_docs` and `get_doc`. Guide for both servers: https://inspectagents.com/mcp/
