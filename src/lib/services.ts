/**
 * The four consulting topics. Copy describes what a call covers, never outcomes or client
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
  icon: 'shield' | 'brain' | 'factory' | 'loop';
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
    title: 'Software factory: agents that ship',
    oneLiner: 'Coding agents that ship to production without wrecking it.',
    tldr: 'Coding agents can now open PRs, run migrations and deploy. We set up the factory around them: specs, tests, review gates and limits on what they can touch.',
    bullets: [
      'Spec-first workflows that agents can follow and humans can review',
      'Test, review and deploy gates sized to the risk of each change',
      'Credentials and environments that keep agents away from production data',
    ],
    inTheCall: [
      'How your team uses coding agents today',
      'Where an agent could reach production or secrets',
      'The smallest set of gates that makes it safe to go faster',
    ],
    faq: [
      { q: 'Which coding agents?', a: 'Claude Code, Cursor, Codex, Copilot and custom agents. The gates are the same whichever you use.' },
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
