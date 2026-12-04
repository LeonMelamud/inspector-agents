/** DATABASE_URL=... npm run import:resend -- contacts.csv  (see src/lib/resend-import.ts) */
import { readFileSync } from 'node:fs';
import { getPool } from '@/lib/db';
import { importResendContacts, parseCsv } from '@/lib/resend-import';

const file = process.argv[2];
if (!file) {
  console.error('usage: npm run import:resend -- <resend-contacts.csv>');
  process.exit(1);
}
(async () => {
  const rows = parseCsv(readFileSync(file, 'utf8'));
  if (rows.length === 0) {
    console.error('no rows: the CSV needs a header row with an "email" column');
    process.exit(1);
  }
  const result = await importResendContacts(rows);
  console.log(`imported ${result.imported}, already there ${result.skipped}, invalid email ${result.invalid}`);
  await getPool().end();
})().catch((err) => {
  console.error('import failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
