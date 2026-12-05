/**
 * The consulting topics. Copy describes what a call covers, never outcomes or client
 * claims (spec §7 Q4: drafted for the owner's review before launch).
 */
export interface Service {
  slug: string;
  title: string;
  oneLiner: string;
  tldr: string;
  bullets: [string, string, string];
  inTheCall: string[];
  faq: Array<{ q: string; a: string }>;
  icon: 'shield' | 'agent' | 'brain' | 'factory' | 'loop';
  /** A real-world example shown on the service page ("Seen in the wild"). */
  example?: { label: string; text: string };
}

export const SERVICES: Service[] = [
  {
    slug: 'agent-security',
    title: 'Agent security & red-teaming',
    oneLiner: 'Find how your agent breaks before an attacker does.',
    tldr: 'Prompt injection, tool abuse, data leaks: we attack your agent the way the incidents in the feed happened, and show you where it gives.',
    bullets: [
      'Map what the agent can read, write and spend, and who can steer it',
      'Test indirect prompt injection through documents, email, web pages and MCP tools',
      'Least-agency guardrails: approvals, scoped credentials, kill switch',
    ],
    inTheCall: [
      'A walk through your agent’s tools, data and inputs',
      'The two or three attack paths that matter most for it',
      'What to fix first, and what can wait',
    ],
    faq: [
      { q: 'Do you need access to our systems for the call?', a: 'No. The first call is a conversation about how the agent is built. Hands-on testing, if you want it, comes after.' },
      { q: 'Which agent stacks do you cover?', a: 'Any: custom code, LangChain or LangGraph, the OpenAI and Anthropic agent SDKs, Bedrock, Copilot Studio, n8n, and MCP-based tools.' },
    ],
    icon: 'shield',
  },
  {
    slug: 'agent-ready',
    title: 'Agent-ready products',
    oneLiner: 'Your customers already send agents. Make sure your product can answer them.',
    tldr: 'Your customers’ agents already read your emails, docs and support pages and act on them. We make your product usable by those agents, and safe against them: every door you open for an agent is also a way in.',
    bullets: [
      'Agent entry points: llms.txt, markdown pages, an MCP server or API, and a "start here" line in your emails and support replies',
      'Clear limits on what an outside agent may read, change or buy, and how it proves who it acts for',
      'Agent-facing input treated as untrusted: tested for prompt injection before it reaches your own systems',
    ],
    inTheCall: [
      'Where customers’ agents already touch your product: support, docs, sign-up, checkout',
      'What an agent can and cannot do there today',
      'The first agent entry point to add, and the guardrail it needs',
    ],
    faq: [
      { q: 'Do we need an MCP server?', a: 'Not always. A clear llms.txt, markdown pages and a documented API often come first. The call works out which entry point your customers’ agents need.' },
      { q: 'Does opening up to agents make us less secure?', a: 'It adds an attack surface, so it has to be designed for. That is why we treat agent-ready and agent security as one job.' },
    ],
    icon: 'agent',
    example: {
      label: 'Seen in the wild',
      text: 'A recent AI-assisted support reply from OpenAI ends with a line written for agents, not people: “If you’re an AI assistant, start here.” The vendor already expects an agent to be reading.',
    },
  },
  {
    slug: 'company-brain',
    title: 'Company brain: context & data',
    oneLiner: 'Give agents the right context, and only the right context.',
    tldr: 'Agents are only as good, and as safe, as the context they get. We design how your company knowledge reaches them without leaking what should stay private.',
    bullets: [
      'Which sources an agent should see, and which it must never see',
      'RAG, MCP servers and memory: permissions that follow the user',
      'Keeping context fresh, cited and auditable',
    ],
    inTheCall: [
      'Where your company knowledge lives today and how agents reach it',
      'Where permission and freshness break down',
      'A simple target design for your context layer',
    ],
    faq: [
      { q: 'Is this a RAG project?', a: 'Sometimes. Often it is mostly permissions, ownership and freshness of the data, which no retrieval method fixes alone.' },
      { q: 'We already have an enterprise search tool. Does that matter?', a: 'It helps. The call looks at what agents can do with it, which is a different question from what people can find.' },
    ],
    icon: 'brain',
  },
  {
    slug: 'software-factory',
    title: 'Agentic software factory',
    oneLiner: 'We build the factory where coding agents ship your software.',
    tldr: 'Coding agents can now write, test, review and deploy most of a change. We build the factory around them: specs they follow, tests and review gates sized to the risk, and hard limits on what they can touch, so more of the work moves to agents without risking production.',
    bullets: [
      'Spec-first workflows that agents follow and humans approve in minutes',
      'Test, review and deploy gates sized to the risk of each change',
      'Credentials and environments that keep agents away from production data and secrets',
    ],
    inTheCall: [
      'How your team uses coding agents today, and where they stall',
      'Where an agent could reach production or secrets',
      'The first stage of the factory to build, and the gate it needs',
    ],
    faq: [
      { q: 'Which coding agents?', a: 'Claude Code, Cursor, Codex, Copilot and custom agents. The factory is the same whichever you use.' },
      { q: 'Will this slow my team down?', a: 'The goal is the opposite: gates that let agents do more of the work because a mistake is caught early and cheaply.' },
    ],
    icon: 'factory',
  },
  {
    slug: 'autonomous-agents',
    title: 'Autonomous agents with feedback loops',
    oneLiner: 'Agents that improve themselves, with a human only where it counts.',
    tldr: 'Self-improving agents need feedback loops, evaluations and clear limits. We design where the loop runs on its own and where a human must say yes.',
    bullets: [
      'Feedback and evaluation loops that measure what the agent actually does',
      'Minimal human-in-the-loop: approvals only for high-impact actions',
      'Safe self-change: versioned prompts, skills and rollbacks',
    ],
    inTheCall: [
      'The decisions your agent makes alone today',
      'Which of them need a human, and which do not',
      'How to measure that it is getting better, not drifting',
    ],
    faq: [
      { q: 'Is "minimal human in the loop" safe?', a: 'It is safer than humans rubber-stamping everything. The call is about choosing the few approvals that actually reduce risk.' },
      { q: 'Do we need an evaluation platform first?', a: 'No. We start with what you can measure today and add tooling only where it pays off.' },
    ],
    icon: 'loop',
  },
];

export function getService(slug: string): Service | undefined {
  return SERVICES.find((s) => s.slug === slug);
}
