/**
 * Idempotency-Key support for write operations (feedback submissions).
 *
 * Two layers, both real:
 *  1. The record id is derived from the key (sha256), so a retry with the same
 *     key always gets the same id, on any server instance. Downstream readers of
 *     the feedback log can dedupe on that id.
 *  2. An in-memory replay cache (per server instance, 24 hours) returns the
 *     stored response for a repeated key without recording the submission again,
 *     and rejects a reused key whose request body differs.
 *
 * There is no shared database, so layer 2 only covers retries that reach the same
 * instance. Layer 1 holds everywhere.
 */

import { createHash } from 'node:crypto';

export const IDEMPOTENCY_WINDOW_SECONDS = 24 * 60 * 60;
const MAX_ENTRIES = 5_000;
const KEY_PATTERN = /^[\x21-\x7e]{1,255}$/; // visible ASCII, 1-255 chars

interface StoredResponse {
  fingerprint: string;
  status: number;
  body: unknown;
  expiresAt: number;
}

const store = new Map<string, StoredResponse>();

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function evict(now: number): void {
  for (const [k, v] of store) {
    if (v.expiresAt <= now) store.delete(k);
  }
  // Still too big: drop the oldest entries (Map keeps insertion order)
  while (store.size >= MAX_ENTRIES) {
    const oldest = store.keys().next().value;
    if (oldest === undefined) break;
    store.delete(oldest);
  }
}

/** Validate a client-supplied idempotency key. */
export function validateIdempotencyKey(key: string): string | null {
  return KEY_PATTERN.test(key)
    ? null
    : 'Idempotency-Key must be 1-255 visible ASCII characters (a UUID works well).';
}

/** Read the Idempotency-Key header. Returns undefined when absent. */
export function readIdempotencyKey(request: Request): { key?: string; error?: string } {
  const raw = request.headers.get('idempotency-key');
  if (raw === null) return {};
  const key = raw.trim();
  const error = validateIdempotencyKey(key);
  return error ? { error } : { key };
}

/** Deterministic record id for a key, e.g. fb_3f9a... */
export function idFromKey(prefix: string, scope: string, key: string): string {
  return `${prefix}_${sha256(`${scope}:${key}`).slice(0, 24)}`;
}

/** Stable hash of the meaningful request fields, to detect key reuse with a different body. */
export function fingerprint(value: unknown): string {
  return sha256(JSON.stringify(value));
}

export type IdempotencyLookup =
  | { kind: 'miss' }
  | { kind: 'replay'; status: number; body: unknown }
  | { kind: 'conflict' };

export function lookupIdempotent(scope: string, key: string, fp: string): IdempotencyLookup {
  const now = Date.now();
  const entry = store.get(`${scope}:${key}`);
  if (!entry || entry.expiresAt <= now) return { kind: 'miss' };
  if (entry.fingerprint !== fp) return { kind: 'conflict' };
  return { kind: 'replay', status: entry.status, body: entry.body };
}

export function rememberIdempotent(
  scope: string,
  key: string,
  fp: string,
  status: number,
  body: unknown,
): void {
  const now = Date.now();
  evict(now);
  store.set(`${scope}:${key}`, {
    fingerprint: fp,
    status,
    body,
    expiresAt: now + IDEMPOTENCY_WINDOW_SECONDS * 1000,
  });
}
