# inspectagents

Official SDK and CLI for [InspectAgents](https://inspectagents.com): a public database of
documented AI chatbot and agent failures (hallucinations, prompt injection, data leaks,
jailbreaks and more), each with its source and prevention steps, plus the AI Agent Risk Checklist.

Free, no account or API key.

## CLI

```sh
npx inspectagents search "prompt injection" --severity High
npx inspectagents failure <id>
npx inspectagents checklist --severity critical
npx inspectagents --help
```

Add `--json` for machine-readable output.

## SDK

```sh
npm install inspectagents
```

```js
import { InspectAgents } from 'inspectagents';

const ia = new InspectAgents();

const { data, pagination } = await ia.listFailures({ q: 'chatbot', category: 'Hallucination', limit: 10 });
for (const failure of data) console.log(failure.date, failure.company, failure.title);

const failure = await ia.getFailure(data[0].id); // description, impact, cost, source, prevention steps

// Every critical checklist item, following the cursor page by page
for await (const item of ia.iterateChecklist({ severity: 'critical' })) {
  console.log(item.section, item.name);
}

// Report a new incident (test: true validates without recording anything)
await ia.sendFeedback(
  { type: 'incident', message: 'Company X chatbot invented a refund policy', url: 'https://example.com/story' },
  { idempotencyKey: crypto.randomUUID(), test: true },
);
```

Methods: `listFailures`, `iterateFailures`, `getFailure`, `listChecklist`, `iterateChecklist`,
`sendFeedback`. Errors throw `InspectAgentsError` with the HTTP `status` and the API's error
`code`. Types are included. Works in Node 18+, Deno, Bun and browsers. Zero dependencies.

## For AI agents

- MCP servers (streamable HTTP, no sign-in): `https://inspectagents.com/api/mcp/` (failures,
  risk assessment, checklist, feedback, AI threat feed, consultation requests) and `https://inspectagents.com/api/mcp/docs/` (docs search).
  Listed in the official MCP Registry as `com.inspectagents/failures` and `com.inspectagents/docs`.
- REST API: [OpenAPI 3.1](https://inspectagents.com/api/openapi.json) ·
  [docs](https://inspectagents.com/docs/) · [llms.txt](https://inspectagents.com/llms.txt)
- Rules for coding agents: [AGENTS.md](https://github.com/LeonMelamud/inspector-agents/blob/main/AGENTS.md)

## License

MIT
