/**
 * One-time recovery of past quiz and waitlist signups from a Resend contacts CSV export
 * (spec: "Recover past leads"). Rows become leads with source 'resend-import', already marked
 * forwarded so the retry job never mails them to anyone. Run: npm run import:resend -- <file.csv>
 */
import { insertLead, markForwarded } from '@/lib/leads';
import { query } from '@/lib/db';
import { sanitizeEmail } from '@/lib/sanitize';

export type CsvRow = Record<string, string>;

/** RFC 4180 CSV to objects keyed by the lowercased header. No rows when there is no email column. */
export function parseCsv(text: string): CsvRow[] {
  const records: string[][] = [];
  let field = '';
  let record: string[] = [];
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      record.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      record.push(field);
      records.push(record);
      record = [];
      field = '';
    } else field += c;
  }
  if (field || record.length) {
    record.push(field);
    records.push(record);
  }
  const [header, ...rest] = records.filter((r) => r.some((f) => f.trim() !== ''));
  if (!header) return [];
  const keys = header.map((h) => h.trim().toLowerCase());
  if (!keys.includes('email')) return [];
  return rest.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? '').trim()])));
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function importResendContacts(
  rows: CsvRow[],
): Promise<{ imported: number; skipped: number; invalid: number }> {
  let imported = 0;
  let skipped = 0;
  let invalid = 0;
  for (const row of rows) {
    const email = sanitizeEmail(row.email);
    if (!EMAIL_RE.test(email)) {
      invalid++;
      continue;
    }
    const existing = await query<{ id: string }>(
      "select id from leads where source = 'resend-import' and lower(email) = $1 limit 1",
      [email],
    );
    if (existing.length > 0) {
      skipped++;
      continue;
    }
    const name = [row.first_name, row.last_name].filter(Boolean).join(' ').slice(0, 200) || null;
    const lead = await insertLead({
      source: 'resend-import',
      name,
      email,
      payload: {
        resendCreatedAt: row.created_at || null,
        unsubscribed: /^(true|1|yes)$/i.test(row.unsubscribed ?? ''),
      },
    });
    await markForwarded(lead.id);
    imported++;
  }
  return { imported, skipped, invalid };
}
