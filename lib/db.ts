import postgres from 'postgres';

/* One connection pool per server instance. In development Next reloads modules
   on every edit, so the pool is parked on globalThis to avoid leaking one per
   reload. On Vercel use Neon's *pooled* connection string. */

const globalForSql = globalThis as unknown as { sql?: ReturnType<typeof postgres> };

export const sql =
  globalForSql.sql ??
  postgres(process.env.DATABASE_URL ?? 'postgres://localhost/otc_web', {
    max: process.env.NODE_ENV === 'production' ? 3 : 5,
    idle_timeout: 20,
    // Neon's pooler (PgBouncer, transaction mode) does not support prepared statements.
    prepare: false,
  });

if (process.env.NODE_ENV !== 'production') globalForSql.sql = sql;
