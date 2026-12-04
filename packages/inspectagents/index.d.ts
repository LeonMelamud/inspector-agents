export declare const DEFAULT_BASE_URL: 'https://inspectagents.com';
export declare const VERSION: string;

export type FailureCategory =
  | 'Hallucination'
  | 'Prompt Injection'
  | 'Security'
  | 'Bias'
  | 'Jailbreak'
  | 'Misinformation'
  | 'Privacy'
  | 'Safety';
export type FailureSeverity = 'Low' | 'Medium' | 'High' | 'Critical';
export type ChecklistSeverity = 'critical' | 'high' | 'medium';
export type FeedbackType = 'feedback' | 'correction' | 'incident' | 'suggestion';

export declare const FAILURE_CATEGORIES: readonly FailureCategory[];
export declare const FAILURE_SEVERITIES: readonly FailureSeverity[];
export declare const CHECKLIST_SEVERITIES: readonly ChecklistSeverity[];
export declare const FEEDBACK_TYPES: readonly FeedbackType[];

export interface Failure {
  id: string;
  title: string;
  company: string;
  /** YYYY-MM-DD */
  date: string;
  category: FailureCategory;
  severity: FailureSeverity;
  description: string;
  impact: string;
  cost: string | null;
  source: string;
  sourceUrl: string;
  prevention: string[];
  [key: string]: unknown;
}

export interface ChecklistItem {
  name: string;
  description: string;
  severity: ChecklistSeverity;
  section: string;
}

export interface Pagination {
  limit: number;
  total: number;
  has_more: boolean;
  next_cursor: string | null;
}

export interface Page<T> {
  data: T[];
  pagination: Pagination;
}

export interface ListFailuresParams {
  /** Words to search in titles, companies and descriptions */
  q?: string;
  category?: FailureCategory;
  severity?: FailureSeverity;
  year?: number;
  /** 1-50, default 10 */
  limit?: number;
  cursor?: string;
}

export interface ListChecklistParams {
  severity?: ChecklistSeverity;
  /** Section name or number, e.g. "Prompt Injection" */
  section?: string;
  q?: string;
  /** 1-100, default 25 */
  limit?: number;
  cursor?: string;
}

export interface Feedback {
  type: FeedbackType;
  /** Up to 5000 characters */
  message: string;
  /** Which AI agent or tool is sending it */
  source?: string;
  /** Reference URL */
  url?: string;
}

export interface FeedbackResponse {
  success: true;
  id: string;
  message: string;
  note: string;
  test?: true;
}

export interface InspectAgentsOptions {
  baseUrl?: string;
  fetch?: typeof fetch;
  userAgent?: string;
}

export declare class InspectAgentsError extends Error {
  status?: number;
  code?: string;
  body?: unknown;
}

export declare class InspectAgents {
  constructor(options?: InspectAgentsOptions);
  readonly baseUrl: string;
  request<T = unknown>(
    path: string,
    init?: { params?: Record<string, unknown>; method?: string; body?: unknown; headers?: Record<string, string> },
  ): Promise<T>;
  listFailures(params?: ListFailuresParams): Promise<Page<Failure>>;
  iterateFailures(params?: ListFailuresParams): AsyncGenerator<Failure, void, unknown>;
  getFailure(id: string): Promise<Failure>;
  listChecklist(params?: ListChecklistParams): Promise<Page<ChecklistItem>>;
  iterateChecklist(params?: ListChecklistParams): AsyncGenerator<ChecklistItem, void, unknown>;
  sendFeedback(feedback: Feedback, options?: { idempotencyKey?: string; test?: boolean }): Promise<FeedbackResponse>;
}

export default InspectAgents;
