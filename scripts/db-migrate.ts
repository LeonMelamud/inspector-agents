/** Apply the schema by hand: DATABASE_URL=... npm run db:migrate */
import { ensureSchema, getPool } from '@/lib/db';

ensureSchema()
  .then(async () => {
    console.log('schema applied');
    await getPool().end();
  })
  .catch((err) => {
    console.error('migration failed:', err.message);
    process.exit(1);
  });
