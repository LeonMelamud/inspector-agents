/**
 * InspectAgents SDK: a small client for the public InspectAgents REST API
 * (https://inspectagents.com): documented AI chatbot and agent failures, the AI Agent Risk
 * Checklist, and agent feedback.
 *
 * Free, no account or API key. Zero dependencies; works in Node 18+, Deno, Bun and browsers.
 */

export const DEFAULT_BASE_URL = 'https://inspectagents.com';
export const VERSION = '1.0.0';

export const FAILURE_CATEGORIES = Object.freeze([
  'Hallucination',
  'Prompt Injection',
  'Security',
  'Bias',
  'Jailbreak',
  'Misinformation',
  'Privacy',
  'Safety',
]);
export const FAILURE_SEVERITIES = Object.freeze(['Low', 'Medium', 'High', 'Critical']);
export const CHECKLIST_SEVERITIES = Object.freeze(['critical', 'high', 'medium']);
export const FEEDBACK_TYPES = Object.freeze(['feedback', 'correction', 'incident', 'suggestion']);

/** Error for any non-2xx answer, carrying the API's error code and HTTP status. */
export class InspectAgentsError extends Error {
  constructor(message, { status, code, body } = {}) {
    super(message);
    this.name = 'InspectAgentsError';
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

/** Drop trailing slashes without a regex (a `/\/+$/` replace is polynomial on long input). */
function trimTrailingSlashes(url) {
  let end = url.length;
  while (end > 0 && url[end - 1] === '/') end--;
  return url.slice(0, end);
}

function query(params) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value === undefined || value === null || value === '') continue;
    search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}

export class InspectAgents {
  /**
   * @param {{ baseUrl?: string, fetch?: typeof fetch, userAgent?: string }} [options]
   */
  constructor(options = {}) {
    this.baseUrl = trimTrailingSlashes(options.baseUrl ?? DEFAULT_BASE_URL);
    this.fetch = options.fetch ?? globalThis.fetch;
    if (typeof this.fetch !== 'function') {
      throw new Error('No fetch available: pass options.fetch or use Node 18+');
    }
    this.userAgent =
      options.userAgent ?? `inspectagents-sdk/${VERSION} (+https://github.com/LeonMelamud/inspector-agents)`;
  }

  async request(path, { params, method = 'GET', body, headers: extra } = {}) {
    const url = `${this.baseUrl}/api/v1${path}${query(params)}`;
    const headers = { Accept: 'application/json', ...extra };
    if (typeof window === 'undefined') headers['User-Agent'] = this.userAgent;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await this.fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    let json;
    try {
      json = await res.json();
    } catch {
      json = undefined;
    }
    if (!res.ok) {
      const error = json && json.error;
      const message =
        (typeof error === 'string' && error) ||
        (error && typeof error === 'object' && error.message) ||
        `InspectAgents API returned HTTP ${res.status} for ${path}`;
      const code = (json && json.code) || (error && typeof error === 'object' && error.code) || undefined;
      throw new InspectAgentsError(message, { status: res.status, code, body: json });
    }
    return json;
  }

  /** Search documented AI failures: `{ data, pagination }`. */
  listFailures(params = {}) {
    return this.request('/failures/', { params });
  }

  /** Every failure matching the filters, following `pagination.next_cursor`. */
  async *iterateFailures(params = {}) {
    yield* this.#iterate('/failures/', params);
  }

  /** The full record of one failure. Throws InspectAgentsError with status 404 when there is none. */
  getFailure(id) {
    if (!id) throw new TypeError('getFailure needs a failure id');
    return this.request(`/failures/${encodeURIComponent(id)}/`);
  }

  /** Items of the AI Agent Risk Checklist: `{ data, pagination }`. */
  listChecklist(params = {}) {
    return this.request('/checklist/', { params });
  }

  /** Every checklist item matching the filters, following `pagination.next_cursor`. */
  async *iterateChecklist(params = {}) {
    yield* this.#iterate('/checklist/', params);
  }

  /**
   * Send feedback, a correction, a suggestion or a new AI incident report for review.
   * `test: true` validates the submission without recording it. Reuse `idempotencyKey`
   * when retrying so the report is recorded once.
   */
  sendFeedback(feedback, { idempotencyKey, test = false } = {}) {
    if (!feedback || !feedback.type || !feedback.message) {
      throw new TypeError('sendFeedback needs { type, message }');
    }
    const headers = {};
    if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
    if (test) headers['X-Test-Mode'] = 'true';
    return this.request('/feedback/', { method: 'POST', body: feedback, headers });
  }

  async *#iterate(path, params) {
    let { cursor, ...filters } = params;
    for (;;) {
      const { data, pagination } = await this.request(path, { params: { ...filters, cursor } });
      yield* data;
      if (!pagination || !pagination.has_more || !pagination.next_cursor) return;
      cursor = pagination.next_cursor;
    }
  }
}

export default InspectAgents;
