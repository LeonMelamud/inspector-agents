/**
 * Category and severity for a feed item, from keyword rules. The first matching category rule
 * wins (order matters). "AI-powered attack" (attackers using AI) is a ninth category added to
 * the spec's eight after a dry run on live feeds (2026-12-04) showed it is the largest group;
 * an item that matches no rule falls back to "Agent gone rogue".
 */

export const THREAT_CATEGORIES = [
  { id: 'prompt-injection', label: 'Prompt injection' },
  { id: 'jailbreak', label: 'Jailbreak' },
  { id: 'supply-chain', label: 'Supply chain (MCP & plugins)' },
  { id: 'deepfake-fraud', label: 'Deepfake & fraud' },
  { id: 'regulation', label: 'Regulation & lawsuits' },
  { id: 'data-leak', label: 'Data leak' },
  { id: 'hallucination', label: 'Hallucination harm' },
  { id: 'agent-rogue', label: 'Agent gone rogue' },
  { id: 'ai-attack', label: 'AI-powered attack' },
] as const;

export type ThreatCategory = (typeof THREAT_CATEGORIES)[number]['id'];
export type ThreatSeverity = 'high' | 'medium' | 'low';

export const THREAT_CATEGORY_IDS = THREAT_CATEGORIES.map((c) => c.id) as ThreatCategory[];

export function categoryLabel(id: string): string {
  return THREAT_CATEGORIES.find((c) => c.id === id)?.label ?? 'Other';
}

const RULES: Array<[ThreatCategory, RegExp]> = [
  ['prompt-injection', /prompt[- ]injection|indirect injection|injected (?:prompt|instruction)|instruction injection|tool poisoning/i],
  ['jailbreak', /jailbr(?:eak|oken|eaking)|guardrail bypass|bypass(?:es|ed)? (?:the )?(?:safety|guardrails)/i],
  ['supply-chain', /\bMCP\b|model context protocol|supply[- ]chain|\bnpm\b|\bPyPI\b|hugging ?face|malicious (?:package|extension|plugin|model|server)|\bplugins?\b|\bextensions?\b|typosquat/i],
  ['deepfake-fraud', /deep ?fakes?|voice clon|impersonat|\bscam|\bfraud|phishing/i],
  ['regulation', /lawsuit|\bsue[sd]?\b|\bfined\b|\bfines\b|regulat|\bcourt\b|\bjudge\b|\bFTC\b|\bGDPR\b|\bAI Act\b|attorney general|legislat|\bbill\b|\bbans?\b|\bbanned\b|class action/i],
  ['data-leak', /\bleak|expos(?:ed|es|ure)|exfiltrat|breach|\brecords\b|personal data|\bPII\b|\bsecrets?\b|credentials/i],
  ['hallucination', /hallucinat|fake citations|invent(?:ed|s)|fabricat|made[- ]up|misinformation|false (?:claims|information)/i],
  ['agent-rogue', /\brogue\b|\bdelet(?:ed|es|ing)\b|\bwiped?\b|off the rails|unauthori[sz]ed (?:action|purchase|transaction)|without (?:permission|approval)|\bdestroy/i],
  ['ai-attack', /\battack|\bhack|\bexploit|\bcompromis|\bmalware|\bbackdoor|\bransomware|zero[- ]day|\b0-day\b|\bsteal|\bstole/i],
];

/**
 * True when `text` matches the category's own keyword rule. False for items that reached
 * 'agent-rogue' only as the fallback, so topic pages can leave those out.
 */
export function matchesCategoryRule(category: string, text: string): boolean {
  const rule = RULES.find(([id]) => id === category);
  return Boolean(rule && rule[1].test(text));
}

export function classifyThreat(text: string): ThreatCategory {
  for (const [id, re] of RULES) if (re.test(text)) return id;
  return 'agent-rogue';
}

const HIGH = /in the wild|actively exploit|\bexploited\b|zero[- ]day|\b0-day\b|\bmillions?\b|\bbillions?\b|\$\s?\d[\d.,]*\s?(?:m|bn|b|million|billion)\b|\bstolen\b|\bbreach(?:ed)?\b|\bfined\b|lawsuit filed|critical|\bwiped\b|\bdeleted\b|\bdeath\b|\bsuicide\b/i;
const MEDIUM = /vulnerab|\bflaws?\b|bypass|jailbr|injection|\bleak|\bCVE-|malicious|\battack|exposed|\bscam|\bfraud|lawsuit|\bsued?\b|hijack|poison/i;

export function severityHint(text: string): ThreatSeverity {
  if (HIGH.test(text)) return 'high';
  if (MEDIUM.test(text)) return 'medium';
  return 'low';
}
