/**
 * The whole database schema. Every statement is idempotent: ensureSchema() runs it once per
 * process before the first query, and `npm run db:migrate` runs it by hand.
 */
export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS leads (
  id               text PRIMARY KEY,
  ref              text UNIQUE NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  source           text NOT NULL,
  name             text,
  email            text NOT NULL,
  company          text,
  message          text,
  page             text,
  agent_name       text,
  payload          jsonb,
  forwarded_at     timestamptz,
  forward_attempts integer NOT NULL DEFAULT 0,
  forward_error    text,
  reply_at         timestamptz,
  reply_snippet    text
);
CREATE INDEX IF NOT EXISTS leads_created_idx ON leads (created_at DESC);
CREATE INDEX IF NOT EXISTS leads_email_idx ON leads (lower(email));

CREATE TABLE IF NOT EXISTS rate_events (
  key text NOT NULL,
  at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS rate_events_key_at_idx ON rate_events (key, at);

CREATE TABLE IF NOT EXISTS feed_sources (
  id                   text PRIMARY KEY,
  name                 text NOT NULL,
  feed_url             text UNIQUE NOT NULL,
  kind                 text NOT NULL,
  enabled              boolean NOT NULL DEFAULT true,
  last_fetched_at      timestamptz,
  last_status          text,
  last_error           text,
  consecutive_failures integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS feed_items (
  id               bigserial PRIMARY KEY,
  url              text UNIQUE NOT NULL,
  content_hash     text UNIQUE NOT NULL,
  title            text NOT NULL,
  summary          text NOT NULL DEFAULT '',
  source_id        text NOT NULL,
  source_name      text NOT NULL,
  published_at     timestamptz NOT NULL,
  fetched_at       timestamptz NOT NULL DEFAULT now(),
  category         text NOT NULL,
  severity         text NOT NULL,
  status           text NOT NULL CHECK (status IN ('PUBLISHED', 'REJECTED')),
  rejection_reason text,
  image_url        text
);
CREATE INDEX IF NOT EXISTS feed_items_status_published_idx ON feed_items (status, published_at DESC);
`;
