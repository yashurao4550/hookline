import pg from 'pg';
const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === 'disable' ? false : { rejectUnauthorized: false },
  max: 5,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 10000
});

const TABLES = new Set(['trainees','auth_tokens','sessions','answers','questions','settings']);
const IDENT = /^[a-z_][a-z0-9_]*$/i;
const ident = value => {
  if (!IDENT.test(value)) throw new Error('invalid database identifier');
  return `"${value}"`;
};

class Query {
  constructor(table, op, payload = {}) {
    if (!TABLES.has(table)) throw new Error('unknown table');
    this.table = table; this.op = op; Object.assign(this, payload);
    this.filters = []; this.max = null; this.orderBy = null; this.columns = '*';
  }
  select(columns = '*') { this.columns = columns; return this; }
  eq(key, value) { this.filters.push([key, value]); return this; }
  order(column, { ascending = true } = {}) { this.orderBy = { column, ascending }; return this; }
  limit(count) { this.max = count; return this; }
  then(resolve, reject) { return this.run().then(resolve, reject); }
  async run() {
    const table = `app.${ident(this.table)}`;
    try {
      const values = [];
      const bind = value => { values.push(value); return `$${values.length}`; };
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
        const where = this.filters.map(([key, value]) => `${ident(key)} = ${bind(value)}`).join(' AND ');
        if (this.op === 'update') {
          const sets = Object.entries(this.patch).map(([key, value]) => `${ident(key)} = ${bind(value)}`).join(', ');
          const returning = this.columns === '*' ? '*' : this.columns.split(',').map(x => ident(x.trim())).join(', ');
          sql = `UPDATE ${table} SET ${sets}${where ? ` WHERE ${where}` : ''} RETURNING ${returning}`;
        } else {
          const cols = this.columns === '*' ? '*' : this.columns.split(',').map(x => ident(x.trim())).join(', ');
          sql = `SELECT ${cols} FROM ${table}${where ? ` WHERE ${where}` : ''}`;
          if (this.orderBy) sql += ` ORDER BY ${ident(this.orderBy.column)} ${this.orderBy.ascending ? 'ASC' : 'DESC'}`;
          if (this.max !== null) sql += ` LIMIT ${Math.max(0, Math.floor(this.max))}`;
        }
      }
      const result = await pool.query(sql, values);
      return { data: result.rows, error: null };
    } catch (error) {
      return { data: null, error: { code: error.code || 'database_error', status: error.code === '23505' ? 409 : 503 } };
    }
  }
}

export function createDatabaseClient() {
  return {
    from(table) {
      return {
        select: columns => new Query(table, 'select').select(columns),
        insert: row => new Query(table, 'insert', { row }),
        insertIfAbsent: (row, opts) => new Query(table, 'insertIfAbsent', { row, opts }),
        update: patch => new Query(table, 'update', { patch })
      };
    }
  };
}

export class BackendError extends Error {
  constructor(code, status = 500) { super(code); this.code = code; this.status = status; }
}

export function errorResponse(error, requestId) {
  const status = Number(error?.status) || 500;
  return Response.json({ error: error?.code || 'internal_error' }, {
    status,
    headers: { 'cache-control': 'no-store', ...(requestId ? { 'x-request-id': requestId } : {}) }
  });
}
