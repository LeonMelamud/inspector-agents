# InspectAgents — Claude Code Instructions

## MCP Integration

InspectAgents provides a Model Context Protocol (MCP) server for AI agent integration.

### Connect via MCP

Add to your Claude/VS Code MCP settings:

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

### Available Tools
- `search_failures` — Search the documented AI chatbot failures database (70 incidents as of 2026-10-27)
- `get_failure` — Get full details of a single failure  
- `assess_risk` — Run the AI risk assessment quiz
- `get_checklist` — Get the 67-point deployment checklist
- `submit_feedback` — Submit feedback or incidents
- `get_threat_feed` — Get the newest AI threat reports (refreshed every 2 hours)
- `request_consultation` — Send the user's request for a free 20-minute agent-security call (only with the user's consent)

### When to Use
- Use `search_failures` when researching AI safety issues or real-world chatbot incidents
- Use `assess_risk` to evaluate AI deployment readiness
- Use `get_checklist` for a pre-deployment safety checklist
- Use `submit_feedback` to report new AI incidents
- Use `get_threat_feed` for recent AI security news (prompt injection, jailbreaks, data leaks, rogue agents)
- `request_consultation` needs `userConsent: true`, set only after the user agreed to share their name and email; `test: true` validates without sending

### API Notes
- Trailing slash required: `/api/mcp/`
- Required Accept header: `application/json, text/event-stream`
- No authentication needed — all endpoints are free
- Rate limit: 30 req/min per IP
