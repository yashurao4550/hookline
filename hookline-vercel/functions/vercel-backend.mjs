import pg from 'pg';
const { Pool } = pg;

const connectionString = process.env.DATABASE_URL?.trim();
const pool = connectionString ? new Pool({
  connectionString,
  ssl: process.env.DATABASE_SSL === 'disable' ? false : { rejectUnauthorized: false },
  max: Math.max(1, Math.min(5, Number(process.env.PGPOOL_MAX) || 3)),
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 10000,
  allowExitOnIdle: true
}) : null;

const TABLES = new Set([
  'trainees', 'auth_tokens', 'sessions', 'answers', 'questions', 'settings',
  'achievements', 'trainee_achievements', 'xp_transactions', 'learning_progress'
]);
const IDENT = /^[a-z_][a-z0-9_]*$/i;
const ident = value => {
  if (!IDENT.test(value)) throw new Error('invalid database identifier');
  return `"${value}"`;
};
const isoRows = rows => rows.map(row => Object.fromEntries(
  Object.entries(row).map(([key, value]) => [key, value instanceof Date ? value.toISOString() : value])
));

class Query {
  constructor(table, op, payload = {}, executor = pool) {
    if (!TABLES.has(table)) throw new Error('unknown table');
    this.table = table; this.op = op; this.executor = executor; Object.assign(this, payload);
    this.filters = []; this.ranges = []; this.max = null; this.orderBy = null; this.columns = '*';
  }
  select(columns = '*') { this.columns = columns; return this; }
  eq(key, value) { this.filters.push([key, value]); return this; }
  gte(key, value) { this.ranges.push([key, value]); return this; }
  sum(column, groupBy = null) { this.sumColumn = column; this.groupBy = groupBy; return this; }
  order(column, { ascending = true } = {}) { this.orderBy = { column, ascending }; return this; }
  limit(count) { this.max = count; return this; }
  then(resolve, reject) { return this.run().then(resolve, reject); }
  async run() {
    if (!this.executor) return { data: null, error: { code: 'database_not_configured', status: 503 } };
    const table = `app.${ident(this.table)}`;
    try {
      const values = [];
       // node-postgres serializes JavaScript arrays as PostgreSQL array literals by default.
       // Our persisted arrays live in JSONB columns, so send them as JSON text instead.
       const bind = value => {
         values.push(Array.isArray(value) ? JSON.stringify(value) : value);
         return `$${values.length}`;
       };
      let sql;
      if (this.op === 'insert' || this.op === 'insertIfAbsent') {
        const row = this.row;
        const keys = Object.keys(row);
        const cols = keys.map(ident).join(', ');
        const vals = keys.map(key => bind(row[key])).join(', ');
        const conflict = this.op === 'insertIfAbsent'
          ? ` ON CONFLICT (${(this.opts?.onConflict || 'id').split(',').map(x => ident(x.trim())).join(', ')}) DO NOTHING`
          : '';
        const returning = this.columns === '*' ? '*' : this.columns.split(',').map(x => ident(x.trim())).join(', ');
        sql = `INSERT INTO ${table} (${cols}) VALUES (${vals})${conflict} RETURNING ${returning}`;
      } else {
        const whereParts = this.filters.map(([key, value]) => this.table === 'trainees' && key === 'email'
          ? `LOWER(BTRIM(${ident(key)})) = LOWER(BTRIM(${bind(value)}))`
          : `${ident(key)} = ${bind(value)}`);
        whereParts.push(...this.ranges.map(([key, value]) => `${ident(key)} >= ${bind(value)}`));
        const where = whereParts.join(' AND ');
        if (this.op === 'update') {
          const sets = Object.entries(this.patch).map(([key, value]) => `${ident(key)} = ${bind(value)}`).join(', ');
          const returning = this.columns === '*' ? '*' : this.columns.split(',').map(x => ident(x.trim())).join(', ');
          sql = `UPDATE ${table} SET ${sets}${where ? ` WHERE ${where}` : ''} RETURNING ${returning}`;
        } else if (this.sumColumn) {
          const group = this.groupBy ? `, ${ident(this.groupBy)}` : '';
          const groupBy = this.groupBy ? ` GROUP BY ${ident(this.groupBy)}` : '';
          sql = `SELECT COALESCE(SUM(${ident(this.sumColumn)}), 0)::bigint AS total${group} FROM ${table}${where ? ` WHERE ${where}` : ''}${groupBy}`;
          if (this.max !== null && this.groupBy) sql += ` LIMIT ${Math.max(0, Math.floor(this.max))}`;
        } else {
          const cols = this.columns === '*' ? '*' : this.columns.split(',').map(x => ident(x.trim())).join(', ');
          sql = `SELECT ${cols} FROM ${table}${where ? ` WHERE ${where}` : ''}`;
          if (this.orderBy) sql += ` ORDER BY ${ident(this.orderBy.column)} ${this.orderBy.ascending ? 'ASC' : 'DESC'}`;
          if (this.max !== null) sql += ` LIMIT ${Math.max(0, Math.floor(this.max))}`;
        }
      }
      const result = await this.executor.query(sql, values);
      return { data: isoRows(result.rows), error: null };
    } catch (error) {
      // Keep database diagnostics in server-side logs only; never return driver details or values
      // to clients. These fields are enough to distinguish schema, permission and constraint
      // failures without exposing learner data.
      console.error('Hookline database query failed', {
        table: this.table,
        operation: this.op,
        code: typeof error?.code === 'string' ? error.code : 'unknown',
        relation: typeof error?.table === 'string' ? error.table : undefined,
        column: typeof error?.column === 'string' ? error.column : undefined,
        constraint: typeof error?.constraint === 'string' ? error.constraint : undefined
      });
      const uniqueEmail = error.code === '23505' && error.constraint === 'trainees_email_active_uidx';
      const schemaMissing = ['42P01', '3F000', '42703'].includes(error.code);
      return { data: null, error: { code: uniqueEmail ? 'email_taken' : schemaMissing ? 'database_schema_not_ready' : 'database_unavailable', status: uniqueEmail ? 409 : 503 } };
    }
  }
}

export class BackendError extends Error {
  constructor(code, status = 500) { super(code); this.code = code; this.status = status; }
}

function databaseClient(executor) {
  return {
    from(table) {
      return {
        select: columns => new Query(table, 'select', {}, executor).select(columns),
        sum: (column, groupBy = null) => new Query(table, 'select', {}, executor).sum(column, groupBy),
        insert: row => new Query(table, 'insert', { row }, executor),
        insertIfAbsent: (row, opts) => new Query(table, 'insertIfAbsent', { row, opts }, executor),
        update: patch => new Query(table, 'update', { patch }, executor)
      };
    },
    async advisoryLock(key) {
      if (!executor) throw new BackendError('database_not_configured', 503);
      await executor.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [String(key)]);
    }
  };
}

export function createDatabaseClient() {
  const client = databaseClient(pool);
  return {
    ...client,
    async health() {
      if (!pool) throw new BackendError('database_not_configured', 503);
      try {
        const result = await pool.query(`
          SELECT
            to_regclass('app.trainees') AS trainees,
            to_regclass('app.auth_tokens') AS auth_tokens,
            to_regclass('app.sessions') AS sessions,
            to_regclass('app.answers') AS answers,
            to_regclass('app.questions') AS questions,
            to_regclass('app.settings') AS settings,
            to_regclass('app.achievements') AS achievements,
            to_regclass('app.trainee_achievements') AS trainee_achievements,
            to_regclass('app.xp_transactions') AS xp_transactions,
            to_regclass('app.learning_progress') AS learning_progress
        `);
        if (Object.values(result.rows[0] || {}).some(value => value === null)) {
          throw new BackendError('database_schema_not_ready', 503);
        }
        return true;
      } catch (error) {
        if (error instanceof BackendError) throw error;
        throw new BackendError('database_unavailable', 503);
      }
    },
    async transaction(work) {
      if (!pool) throw new BackendError('database_not_configured', 503);
      let connection;
      try {
        connection = await pool.connect();
        await connection.query('BEGIN');
        const result = await work(databaseClient(connection));
        await connection.query('COMMIT');
        return result;
      } catch (error) {
        if (connection) {
          try { await connection.query('ROLLBACK'); } catch { /* preserve the original failure */ }
        }
        if (error instanceof BackendError) throw error;
        throw new BackendError('database_unavailable', 503);
      } finally {
        connection?.release();
      }
    }
  };
}

export function errorResponse(error, requestId) {
  const status = Number(error?.status) || 500;
  return Response.json({ error: error?.code || 'internal_error' }, {
    status,
    headers: { 'cache-control': 'no-store', ...(requestId ? { 'x-request-id': requestId } : {}) }
  });
}
