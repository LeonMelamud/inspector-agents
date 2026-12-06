---
title: "InspectAgents — How exposed is your AI agent?"
description: "Agent exposure check, a live feed of AI attacks and incidents, documented AI agent failures, and free 20-minute agent-security calls. Free MCP/API access for agents."
canonical: "https://inspectagents.com/"
last-updated: "2026-12-04"
---

# Your AI agent is the next headline. Find out how exposed it is.

> InspectAgents tracks how AI agents fail in public and helps teams close the gaps before theirs does.

## What We Do

- **Agent Exposure Check** — five questions score what your agent can do, what it can reach and who can steer it, then match it to real documented incidents: https://inspectagents.com/#check
- **Live threat feed** — AI attacks, jailbreaks, data leaks and agent incidents collected from security and AI news sources, refreshed every 2 hours: https://inspectagents.com/threats/ (RSS: https://inspectagents.com/threats/feed.xml)
- **Threat topic pages** — explanation, defenses, documented incidents and newest reports per topic: [prompt injection](https://inspectagents.com/threats/prompt-injection/), [jailbreaks](https://inspectagents.com/threats/jailbreak/), [supply chain: MCP & plugins](https://inspectagents.com/threats/supply-chain/), [deepfake & fraud](https://inspectagents.com/threats/deepfake-fraud/), [regulation & lawsuits](https://inspectagents.com/threats/regulation/), [data leaks](https://inspectagents.com/threats/data-leak/), [hallucination harm](https://inspectagents.com/threats/hallucination/), [agents gone rogue](https://inspectagents.com/threats/agent-rogue/), [AI-powered attacks](https://inspectagents.com/threats/ai-attack/)
- **Free 20-minute agent-security call** — https://inspectagents.com/contact/?topic=call

## Services

- **[Agent security & red-teaming](https://inspectagents.com/services/agent-security/)**
- **[Agent-ready products](https://inspectagents.com/services/agent-ready/)**
- **[Company brain: context & data](https://inspectagents.com/services/company-brain/)**
- **[Agentic software factory](https://inspectagents.com/services/software-factory/)**
- **[Autonomous agents with feedback loops](https://inspectagents.com/services/autonomous-agents/)**

## Key Resources

- **[AI Failures Database](https://inspectagents.com/failures/)** — searchable incidents by category, severity, and year
- **[Agent Exposure Check](https://inspectagents.com/quiz/)** — five questions, a score and matched real incidents
- **[67-Point Deployment Checklist](https://inspectagents.com/checklist/)** — Pre-deployment safety checks
- **[Testing Guide](https://inspectagents.com/blog/how-to-test-ai-agents/)** — Step-by-step framework with code examples
- **[AI Safety Glossary](https://inspectagents.com/glossary/)** — 20+ terms defined with examples
- **[Blog](https://inspectagents.com/blog/)** — In-depth analysis of AI failures and prevention

## For AI Agents

- **MCP Server:** `POST https://inspectagents.com/api/mcp/` (trailing slash required); guide: https://inspectagents.com/mcp/
- **Docs MCP Server:** `POST https://inspectagents.com/api/mcp/docs/` (`search_docs`, `get_doc`)
- **InspectAgents API docs:** https://inspectagents.com/docs/ (REST API v1, test mode)
- **REST API:** `POST https://inspectagents.com/api/v1/feedback/` (send `X-Test-Mode: true` to try it without recording anything), `GET https://inspectagents.com/api/v1/threats/`, `POST https://inspectagents.com/api/v1/consultation/`
- **Source code:** https://github.com/LeonMelamud/inspector-agents
- **OpenAPI Spec:** https://inspectagents.com/api/openapi.json
- **LLM Context:** https://inspectagents.com/llms.txt | https://inspectagents.com/llms-full.txt

### MCP Tools Available
1. `search_failures` — Search documented AI failure incidents
2. `get_failure` — Get full details of a single failure
3. `assess_risk` — Run the risk assessment quiz (optional `exposure` answers add an exposure level and matching incidents)
4. `get_checklist` — Get the 67-point testing checklist
5. `submit_feedback` — Submit feedback or new incidents
6. `get_threat_feed` — The newest AI threat reports, refreshed every 2 hours
7. `request_consultation` — Sends the user's request for a free 20-minute agent-security call, with the user's consent

### Quick Start
No authentication required. All endpoints are free.

```bash
curl -X POST https://inspectagents.com/api/mcp/ \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"my-agent","version":"1.0.0"}}}'
```

## Key Statistics

- A growing database of documented AI chatbot failures
- 64% of companies have experienced at least one AI failure (Gartner, McKinsey)
- Air Canada ruling established legal liability for AI chatbot statements
- Most AI failures are preventable with proper testing frameworks

## Notable Incidents

| Incident | Category | Impact |
|----------|----------|--------|
| Chevrolet chatbot sold $80K car for $1 | Prompt Injection | Viral, reputation damage |
| Air Canada chatbot invented refund policy | Hallucination | Lost lawsuit, legal precedent |
| DPD chatbot swore at customers | Jailbreak | Viral, service pulled offline |
| Google Bard factual error | Hallucination | $100B stock market loss |

## Contact

- Email: hello@inspectagents.com
- Security: security@inspectagents.com
- Website: https://inspectagents.com
