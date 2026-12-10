/* PostgreSQL (Neon) para o modo Vercel, com o driver `pg`: uma consulta solta e uma transação.
 * Carregado sob demanda por store/fs.js, só com STORAGE=postgres: o openGym em casa nem o importa.
 *
 * DATABASE_URL é a string do Neon. Na Vercel use a conexão "pooled" (host com -pooler): cada
 * instância da função abre poucas conexões e o PgBouncer do Neon as divide entre todas. */
import pg from 'pg';

let pool = null;

function getPool() {
  if (pool) return pool;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('STORAGE=postgres exige DATABASE_URL (a string de conexão do Neon).');
  pool = new pg.Pool({
    connectionString,
    // O Neon só aceita TLS; a string dele já traz sslmode=require, isto cobre uma string sem ele.
    ssl: /sslmode=disable/.test(connectionString) ? false : { rejectUnauthorized: true },
    max: Math.max(1, +(process.env.PG_POOL_MAX || 5) || 5),
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 10000
  });
  // Uma conexão ociosa que o servidor fechou não pode derrubar o processo.
  pool.on('error', e => console.error('postgres pool', e.message));
  return pool;
}

/** Linhas de um SELECT. */
export async function query(sql, params = []) {
  const r = await getPool().query(sql, params);
  return r.rows;
}

/**
 * Roda `work(run)` numa transação; `run(sql, params)` devolve quantas linhas a instrução afetou.
 * Qualquer erro (inclusive o ConflictError do vfs) desfaz tudo.
 */
export async function transaction(work) {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const out = await work(async (sql, params = []) => (await client.query(sql, params)).rowCount);
    await client.query('COMMIT');
    return out;
  } catch (e) {
    try { await client.query('ROLLBACK'); } catch { /* a conexão já caiu: o servidor desfaz sozinho */ }
    throw e;
  } finally {
    client.release();
  }
}

export async function closePool() {
  if (pool) { const p = pool; pool = null; await p.end(); }
}
