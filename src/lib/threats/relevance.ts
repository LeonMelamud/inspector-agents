/**
 * The relevance gate (keyword rules, no LLM, as on the Robots site): an item belongs in the
 * feed only when it names AI *and* a harm. Broad sources (general security or tech news) must
 * match both in the title; focused sources (AI security research, incident trackers) may match
 * in the title and summary together.
 */

export type SourceKind = 'broad' | 'focused';

const AI_TERMS = new RegExp(
  [
    '\\bA\\.?I\\b',
    'artificial intelligence',
    '\\bLLMs?\\b',
    'large language models?',
    '\\bchat ?bots?\\b',
    '\\bAI[- ]agents?\\b',
    '\\bagentic\\b',
    '\\b(?:autonomous|coding|browser|computer[- ]use) agents?\\b',
    '\\bcopilots?\\b',
    '\\bMCP\\b',
    'model context protocol',
    '\\b(?:Chat)?GPT(?:-?\\d[\\w.]*)?\\b',
    '\\bOpenAI\\b',
    '\\bAnthropic\\b',
    '\\bClaude\\b',
    '\\bGemini\\b',
    '\\bLlama\\b',
    '\\bMistral\\b',
    '\\bDeepSeek\\b',
    '\\bGrok\\b',
    '\\bPerplexity\\b',
    '\\bGen ?AI\\b',
    'generative AI',
    'machine learning',
    '\\bdeep ?fakes?\\b',
    'prompt injection',
    '\\bvibe[- ]cod(?:ing|ed|er)\\b',
    '\\bHugging ?Face\\b',
    '\\bneural networks?\\b',
  ].join('|'),
  'i',
);

const HARM_TERMS = new RegExp(
  [
    '\\battack(?:s|ed|ers?|ing)?\\b',
    '\\bhack(?:s|ed|ers?|ing)?\\b',
    '\\bleak(?:s|ed|ing|age)?\\b',
    '\\bbreach(?:es|ed)?\\b',
    '\\binjection\\b',
    '\\bjailbr(?:eak|eaks|oken|eaking)\\b',
    '\\bexploit(?:s|ed|ing|ation)?\\b',
    '\\bvulnerab(?:le|ility|ilities)\\b',
    '\\bflaws?\\b',
    '\\bCVE-\\d{4}-\\d+',
    '\\bzero[- ]day\\b',
    '\\bmalware\\b',
    '\\bmalicious\\b',
    '\\bphishing\\b',
    '\\bransomware\\b',
    '\\blawsuits?\\b',
    '\\bsue[sd]?\\b',
    '\\bfined\\b',
    '\\bfines\\b',
    '\\bpenalt(?:y|ies)\\b',
    '\\bdelet(?:ed|es|ing)\\b',
    '\\bwiped?\\b',
    '\\bexpos(?:ed|es|ing|ure)\\b',
    '\\bexfiltrat\\w*',
    '\\bfraud(?:ulent|sters?)?\\b',
    '\\bscam(?:s|mers?|med)?\\b',
    '\\bstol(?:e|en)\\b',
    '\\bsteal(?:s|ing)?\\b',
    '\\bbackdoor(?:s|ed)?\\b',
    '\\bpoison(?:s|ed|ing)?\\b',
    '\\bhijack\\w*',
    '\\bbypass(?:es|ed|ing)?\\b',
    '\\bcompromis\\w*',
    '\\bspoof\\w*',
    '\\bimpersonat\\w*',
    '\\bdeep ?fakes?\\b',
    '\\bhallucinat\\w*',
    '\\bdefam\\w*',
    '\\b(?:mis|dis)information\\b',
    '\\brogue\\b',
    '\\bmanipulat\\w*',
    '\\bextort\\w*',
    '\\bbann?(?:ed|s)?\\b',
    '\\binvestigat\\w*',
    '\\bprobes?\\b',
    '\\bunsafe\\b',
    '\\bharm(?:s|ful|ed)?\\b',
    '\\bsuicide\\b',
    '\\bsurveillance\\b',
    '\\bspyware\\b',
    '\\bsecurity (?:risk|hole|incident|bug)s?\\b',
  ].join('|'),
  'i',
);

export interface RelevanceInput {
  title: string;
  summary: string;
  kind: SourceKind;
}

export function assessThreatRelevance({ title, summary, kind }: RelevanceInput): { relevant: boolean; reason?: string } {
  const text = kind === 'broad' ? title : `${title} ${summary}`;
  const ai = AI_TERMS.test(text);
  const harm = HARM_TERMS.test(text);
  if (ai && harm) return { relevant: true };
  const where = kind === 'broad' ? 'title' : 'title or summary';
  if (!ai && !harm) return { relevant: false, reason: `no AI term and no harm term in ${where}` };
  if (!ai) return { relevant: false, reason: `no AI term in ${where}` };
  return { relevant: false, reason: `no harm term in ${where}` };
}
