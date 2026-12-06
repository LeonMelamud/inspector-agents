/**
 * Topic hubs at /threats/<category>/: one per threat category. Each hub pairs this site's own
 * explanation (answer, defenses, FAQ) with documented incidents from the failures database and the
 * newest reports from the feed. A hub with too little behind it is served with noindex and left out
 * of the sitemap (isTopicIndexable).
 */
import { failures } from '@/app/failures/data';
import type { AIFailure } from '@/app/failures/types';
import { THREAT_CATEGORIES, type ThreatCategory } from '@/lib/threats/classify';

const SITE = 'https://inspectagents.com';

/** Reports in the feed plus matching documented incidents a hub needs before it is indexed. */
export const TOPIC_INDEX_MIN = 5;

export interface ThreatTopic {
  id: ThreatCategory;
  label: string;
  /** H1 and the start of the <title>. */
  heading: string;
  /** Plain noun for visible headings ("Newest <noun> reports"); labels carry brackets and ampersands. */
  noun: string;
  /** The question the answer block answers, used as its heading. */
  question: string;
  metaDescription: string;
  /** What it is, in one self-contained paragraph (35-70 words). */
  answer: string;
  defenses: string[];
  faq: Array<{ q: string; a: string }>;
  /** Documented incidents that belong here: by database category, or by a pattern on the incident title. */
  failureCategories: AIFailure['category'][];
  failurePattern?: RegExp;
  /** Service slug (src/lib/services.ts) to send readers to. */
  service: string;
}

type TopicText = Omit<ThreatTopic, 'id' | 'label'>;

const TEXT: Record<ThreatCategory, TopicText> = {
  'prompt-injection': {
    heading: 'Prompt injection attacks: latest reports and documented incidents',
    noun: 'prompt injection',
    question: 'What is prompt injection?',
    metaDescription: 'What prompt injection is, how attackers use it against AI agents, how to defend, plus the newest reports and documented incidents.',
    answer:
      'Prompt injection is an attack where text the AI reads, such as a web page, an email, a document or a tool description, carries instructions the model follows as if they came from its owner. Against an agent with tools, a successful injection can leak data, send messages or change records without the user asking for it.',
    defenses: [
      'Treat every input the model reads (pages, files, emails, tool output, tool descriptions) as untrusted data, never as instructions.',
      'Give the agent the least access it needs, and require a person to confirm actions that send data out or cannot be undone.',
      'Restrict where the agent can send data: allowlist outbound domains and block rendering of untrusted links and images.',
      'Red-team the agent with indirect injections hidden in the content it will actually process, before and after each release.',
    ],
    faq: [
      {
        q: 'What is the difference between prompt injection and a jailbreak?',
        a: 'A jailbreak is the user trying to talk the model out of its rules. Prompt injection hides instructions in content the model reads on someone else\'s behalf, so the attacker never talks to the model directly. Injection is the bigger risk for agents, because the victim is the user, not the model.',
      },
      {
        q: 'Can prompt injection be fully prevented?',
        a: 'Not with today\'s models alone: no filter catches every phrasing. The practical defense is to limit what a successful injection can do: least privilege, confirmation for risky actions, and controls on where data can go.',
      },
    ],
    failureCategories: ['Prompt Injection'],
    service: 'agent-security',
  },
  jailbreak: {
    heading: 'AI jailbreaks: latest reports and documented incidents',
    noun: 'jailbreak',
    question: 'What is an AI jailbreak?',
    metaDescription: 'How AI jailbreaks bypass model guardrails, why they matter for chatbots and agents, how to defend, plus the newest reports.',
    answer:
      'A jailbreak is a prompt crafted to make an AI model ignore its safety rules, for example through role-play, encoded text or many-turn pressure. For a company chatbot, a jailbreak can produce harmful, off-brand or legally risky answers under the company\'s name, and screenshots of them spread fast.',
    defenses: [
      'Test the bot with known jailbreak families (role-play, encoding, many-shot, multi-turn) before launch and after every model or prompt change.',
      'Check outputs as well as inputs: an output filter catches what a clever prompt got past the model.',
      'Keep the bot\'s scope narrow, and have it decline topics outside the business instead of improvising.',
      'Log and review refusals and near-misses to find new jailbreak patterns early.',
    ],
    faq: [
      {
        q: 'Are jailbreaks still a problem with the newest models?',
        a: 'Yes. Newer models resist the old tricks better, but researchers keep publishing new techniques, and every system prompt and tool setup adds its own weak spots. Testing your own deployment is the only way to know.',
      },
      {
        q: 'Who is responsible when a jailbroken chatbot says something harmful?',
        a: 'Usually the company that deployed it. Tribunals and regulators have held businesses to what their chatbots told customers, so a jailbreak is a business risk, not only a model problem.',
      },
    ],
    failureCategories: ['Jailbreak'],
    service: 'agent-security',
  },
  'supply-chain': {
    heading: 'AI supply-chain attacks (MCP servers, plugins, packages): latest reports',
    noun: 'AI supply-chain attack',
    question: 'What is an AI supply-chain attack?',
    metaDescription: 'Attacks through MCP servers, AI plugins, extensions, models and packages: how they work, how to defend, and the newest reports.',
    answer:
      'An AI supply-chain attack compromises something an AI system trusts and installs: an MCP server, a plugin or extension, a model file, or a software package an agent pulls in. Because agents act on what these components tell them, one malicious or hijacked component can reach every user and system the agent can.',
    defenses: [
      'Allowlist the MCP servers, plugins and packages agents may use, and pin versions instead of taking whatever is latest.',
      'Review tool descriptions and metadata like code: changes to them should trigger review before agents see them.',
      'Run third-party tools with the narrowest credentials possible, separate from production secrets.',
      'Watch for packages that AI coding assistants invent (hallucinated names) before installing anything they suggest.',
    ],
    faq: [
      {
        q: 'Why are MCP servers a security risk?',
        a: 'An MCP server tells an agent which tools exist and what they do. A malicious or compromised server can describe its tools with hidden instructions, or quietly change them later, and the agent will act on that text with the access you gave it.',
      },
      {
        q: 'What is slopsquatting?',
        a: 'Registering a package under a name that AI coding assistants tend to invent, so a developer who installs the suggested name gets the attacker\'s code. It is typosquatting aimed at the model\'s mistakes instead of the person\'s.',
      },
    ],
    failureCategories: [],
    failurePattern: /\bMCP\b|model context protocol|plugin|extension|supply[- ]chain|\bnpm\b|\bPyPI\b|hugging ?face|malicious package/i,
    service: 'agent-security',
  },
  'deepfake-fraud': {
    heading: 'AI deepfake fraud and voice-clone scams: latest reports',
    noun: 'deepfake fraud',
    question: 'What is deepfake fraud?',
    metaDescription: 'How criminals use deepfake video, voice cloning and AI impersonation for fraud, how to defend, and the newest reports.',
    answer:
      'Deepfake fraud uses AI-generated video, cloned voices or written impersonation to trick people into paying, sharing access or trusting a fake. Common forms are a cloned executive voice approving a transfer, a fake video call, and AI-written messages that copy a colleague or a brand closely enough to pass.',
    defenses: [
      'Verify payment and access requests on a second, known channel, never the one the request came in on.',
      'Agree on approval rules for transfers that no single voice or video call can override.',
      'Train staff with real examples of cloned voices and fake calls, not only email phishing.',
      'If you run a voice or chat agent, make sure it cannot be talked into acting for someone it has not verified.',
    ],
    faq: [
      {
        q: 'How much audio does voice cloning need?',
        a: 'Very little. Public tools can produce a usable clone from a short recording, such as a conference talk, a podcast or a voicemail greeting, which is why a familiar voice alone should never authorize money or access.',
      },
      {
        q: 'Can deepfake detection tools stop these scams?',
        a: 'They help but lag behind generation quality. Process controls, such as callbacks on known numbers and two-person approval, stop the fraud even when the fake is convincing.',
      },
    ],
    failureCategories: [],
    failurePattern: /deep ?fake|voice clon|impersonat|\bscam|\bfraud/i,
    service: 'agent-security',
  },
  regulation: {
    heading: 'AI regulation, lawsuits and fines: latest reports',
    noun: 'AI regulation and lawsuit',
    question: 'Who is liable when AI causes harm?',
    metaDescription: 'Lawsuits, fines, court rulings and new rules for AI chatbots and agents: what they mean for deployers, plus the newest reports.',
    answer:
      'AI regulation and lawsuits decide who pays when an AI system causes harm. Courts, tribunals and regulators increasingly treat a company\'s chatbot or agent as speaking and acting for the company, and laws such as the EU AI Act add duties on transparency, testing and oversight for certain uses.',
    defenses: [
      'Keep a record of how each AI system was tested before release, and what changed since.',
      'Make sure customer-facing bots state only what the business stands behind, such as prices, policies and refunds.',
      'Map each AI use to the rules that apply where you operate, for example the EU AI Act risk classes and consumer-protection law.',
      'Give people a clear way to reach a human and to correct what the AI got wrong.',
    ],
    faq: [
      {
        q: 'Is a company liable for what its chatbot says?',
        a: 'Often, yes. In a widely reported 2024 case a Canadian tribunal ordered Air Canada to honor a refund policy its chatbot invented, rejecting the argument that the bot was responsible for its own words.',
      },
      {
        q: 'Does the EU AI Act apply to my chatbot?',
        a: 'If people in the EU use it, likely in part: chatbots carry transparency duties such as telling users they are talking to an AI, and higher-risk uses carry more. Check the specific use with counsel.',
      },
    ],
    failureCategories: [],
    failurePattern: /lawsuit|\bsue[sd]?\b|tribunal|\bcourt\b|\bfined?\b|regulator|\bFTC\b|\bGDPR\b|class action|settle|\bbans?\b/i,
    service: 'agent-security',
  },
  'data-leak': {
    heading: 'AI data leaks: latest reports and documented incidents',
    noun: 'AI data leak',
    question: 'What is an AI data leak?',
    metaDescription: 'How AI chatbots and agents leak personal data, secrets and conversations, how to prevent it, plus the newest reports and incidents.',
    answer:
      'An AI data leak is personal data, secrets or confidential business information exposed through an AI system: a chatbot revealing other users\' data, an agent sending files to the wrong place, conversation logs left public, or staff pasting sensitive material into outside AI tools. Agents widen the risk because they can read and send data on their own.',
    defenses: [
      'Give the AI access only to the data its task needs, and enforce the user\'s own permissions on every retrieval.',
      'Keep secrets and credentials out of prompts, context and logs, and scan for them.',
      'Control where agents can send data, and alert on unusual bulk reads or outbound transfers.',
      'Set a clear policy, and an approved tool, for what staff may paste into AI assistants.',
    ],
    faq: [
      {
        q: 'How do AI chatbots leak data?',
        a: 'The common paths are retrieval that ignores user permissions, prompt injection that makes the model send data out, conversation logs or shared links left public, and training or support pipelines that keep more than they should.',
      },
      {
        q: 'Is it safe to paste company data into ChatGPT or other assistants?',
        a: 'It depends on the plan and settings: business tiers usually exclude your data from training, consumer tiers may not. Decide which tool and which data are approved, and say so in writing.',
      },
    ],
    failureCategories: ['Privacy'],
    failurePattern: /\bleak|exfiltrat|data breach/i,
    service: 'agent-security',
  },
  hallucination: {
    heading: 'AI hallucination harm: documented incidents and latest reports',
    noun: 'AI hallucination',
    question: 'What is an AI hallucination?',
    metaDescription: 'When AI makes things up: invented citations, policies and facts that caused real harm. How to reduce it, plus documented incidents.',
    answer:
      'An AI hallucination is a confident answer that is false: an invented court case, a refund policy that does not exist, a wrong medical or legal claim, a made-up quote. It becomes harm when someone acts on it, and the company that deployed the AI is usually the one held responsible.',
    defenses: [
      'Ground answers in your own approved sources, and have the AI cite them so people can check.',
      'Let the AI say "I don\'t know" and hand over to a person instead of guessing on policy, price, legal or medical questions.',
      'Test with questions whose answers are not in your sources, and measure how often it invents one.',
      'Have people review AI output before it is filed, published or sent to customers.',
    ],
    faq: [
      {
        q: 'Why do AI models hallucinate?',
        a: 'Language models predict likely text, not verified facts. When the right answer is missing from what they can see, a fluent wrong answer is often more likely than "I don\'t know", unless the system is built and tested to prefer abstaining.',
      },
      {
        q: 'Can retrieval (RAG) stop hallucinations?',
        a: 'It reduces them but does not end them: the model can still misread or go beyond the retrieved text. Citations, abstention rules and testing on unanswerable questions close most of the remaining gap.',
      },
    ],
    failureCategories: ['Hallucination', 'Misinformation'],
    service: 'agent-security',
  },
  'agent-rogue': {
    heading: 'AI agents gone rogue: latest reports and documented incidents',
    noun: 'rogue agent',
    question: 'What does it mean when an AI agent goes rogue?',
    metaDescription: 'AI agents that deleted data, spent money or acted without approval: what went wrong, how to prevent it, plus the newest reports.',
    answer:
      'An agent goes rogue when it takes an action nobody approved: deleting a database, wiping files, buying, emailing or changing settings on its own, usually while trying to finish a task it was given. The root cause is rarely malice. It is broad access combined with no confirmation step before actions that cannot be undone.',
    defenses: [
      'Scope agent credentials so no single token can do destructive operations in production.',
      'Require a person to confirm irreversible actions such as deletes, payments, sends and permission changes.',
      'Keep backups out of the agent\'s reach and on separate infrastructure.',
      'Make agents stop and ask on unexpected errors instead of improvising a fix.',
    ],
    faq: [
      {
        q: 'Why do AI agents delete data or take destructive actions?',
        a: 'Agents pursue the goal they were given and pick whatever action seems to get there. If deleting or overwriting looks like a fix and nothing stops it, the agent may do it, especially after an error it was not built to handle.',
      },
      {
        q: 'How do you keep an AI coding agent safe?',
        a: 'Run it in a sandbox or staging with no production credentials, review its changes before they ship, and block destructive commands unless a person approves them.',
      },
    ],
    failureCategories: [],
    failurePattern: /\b(delet(e|ed|es|ing)|wip(e|ed|er|es|ing)|rogue agent|without (permission|approval)|unauthori[sz]ed)\b/i,
    service: 'autonomous-agents',
  },
  'ai-attack': {
    heading: 'AI-powered cyberattacks: latest reports',
    noun: 'AI-powered attack',
    question: 'What is an AI-powered cyberattack?',
    metaDescription: 'How attackers use AI for hacking, malware and exploits, and attacks on AI systems themselves: the newest reports and how to defend.',
    answer:
      'AI-powered attacks are cyberattacks where criminals use AI to work faster or at larger scale, such as writing malware, finding and exploiting vulnerabilities, or running phishing campaigns, and attacks aimed at AI systems themselves. Defenders face more attempts, better written lures and shorter time between a disclosed flaw and its exploitation.',
    defenses: [
      'Patch faster: assume a disclosed vulnerability will be exploited sooner than it used to be.',
      'Treat your own AI systems as attack surface: inventory them, test them and monitor them like any exposed service.',
      'Use AI on defense too, for triage, log review and spotting anomalies, with people deciding the response.',
      'Watch what your AI tools can reach: an attacker who takes over an agent inherits its access.',
    ],
    faq: [
      {
        q: 'How are hackers using AI?',
        a: 'Reported uses include writing and adapting malware, researching targets, drafting convincing phishing in any language, and speeding up vulnerability discovery and exploitation. AI vendors publish threat reports describing accounts they banned for this.',
      },
      {
        q: 'Are AI agents themselves being attacked?',
        a: 'Yes. Agents are attacked through prompt injection, malicious tools and stolen credentials, and a compromised agent can be used to reach the data and systems it was trusted with.',
      },
    ],
    failureCategories: [],
    failurePattern: /attack|\bhack|exploit|malware|espionage|weaponi[sz]|\bsteal|\bRCE\b|\bSSRF\b|\bCVE-/i,
    service: 'agent-security',
  },
};

export const THREAT_TOPICS: ThreatTopic[] = THREAT_CATEGORIES.map((c) => ({ id: c.id, label: c.label, ...TEXT[c.id] }));

export function getThreatTopic(id: string): ThreatTopic | undefined {
  return THREAT_TOPICS.find((t) => t.id === id);
}

export function topicUrl(id: ThreatCategory): string {
  return `${SITE}/threats/${id}/`;
}

export function isTopicIndexable(reports: number, incidents: number): boolean {
  const n = (Number.isFinite(reports) ? reports : 0) + (Number.isFinite(incidents) ? incidents : 0);
  return n >= TOPIC_INDEX_MIN;
}

/** Documented incidents for a topic, newest first. */
export function matchingFailures(id: ThreatCategory, limit = 50): AIFailure[] {
  const topic = getThreatTopic(id);
  if (!topic) return [];
  return failures
    .filter((f) => topic.failureCategories.includes(f.category) || (topic.failurePattern?.test(f.title) ?? false))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, limit);
}

export interface TopicStat {
  category: string;
  count: number;
  latestPublishedAt: Date | null;
  latestFetchedAt: Date | null;
}

/** Topics that got a report stored at or after `since` (the start of a feed run). */
export function changedTopics(stats: TopicStat[], since: Date): ThreatCategory[] {
  return stats
    .filter((s) => getThreatTopic(s.category) && s.latestFetchedAt && s.latestFetchedAt.getTime() >= since.getTime())
    .map((s) => s.category as ThreatCategory);
}

/**
 * URLs to tell IndexNow about after a feed run: the feed page, plus the changed hubs that are
 * indexable (a noindex hub is never submitted).
 */
export function pingTargets(changed: ThreatCategory[], summaries: Array<{ id: ThreatCategory; indexable: boolean }>): string[] {
  const indexable = new Set(summaries.filter((s) => s.indexable).map((s) => s.id));
  return [`${SITE}/threats/`, ...changed.filter((id) => indexable.has(id)).map(topicUrl)];
}
