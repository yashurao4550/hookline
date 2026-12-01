// Local preview: serves web/ and runs the real routes.mjs on an in-memory database.
// ELECTRON_RUN_AS_NODE=1 <electron> dev/server.mjs
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WEB = path.join(ROOT, 'web');
const PORT = Number(process.env.PORT || 8123);
const ADMIN_KEY = 'test-key';

const project = (row, cols) => (cols === '*' || !cols
  ? JSON.parse(JSON.stringify(row))
  : Object.fromEntries(cols.split(',').map(col => [col, row[col.trim()]])));

class Query {
  constructor(db, name, op, init = {}) {
    this.db = db; this.name = name; this.op = op; this.filters = []; this.ranges = []; this.max = null; this.orderBy = null; this.cols = null;
    Object.assign(this, init);
  }
  select(cols) { this.cols = cols; return this; }
  eq(key, value) { this.filters.push([key, value]); return this; }
  gte(key, value) { this.ranges.push([key, value]); return this; }
  sum(column, groupBy = null) { this.sumColumn = column; this.groupBy = groupBy; return this; }
  order(col, { ascending = true } = {}) { this.orderBy = { col, ascending }; return this; }
  limit(n) { this.max = n; return this; }
  then(ok, bad) { return Promise.resolve(this.run()).then(ok, bad); }
  run() {
    const table = this.db.table(this.name);
    if (this.op === 'insert' || this.op === 'insertIfAbsent') {
      const keys = this.opts?.onConflict ? this.opts.onConflict.split(',').map(key => key.trim()) : ['id'];
      if (table.some(row => keys.every(key => row[key] === this.row[key]))) {
        if (this.op === 'insert') throw new Error(`duplicate key on ${this.name}`);
        return { data: [], error: null };
      }
      const copy = JSON.parse(JSON.stringify(this.row));
      table.push(copy);
      return { data: this.cols ? [project(copy, this.cols)] : [], error: null };
    }
    let rows = table.filter(row => this.filters.every(([key, value]) => row[key] === value)
      && this.ranges.every(([key, value]) => String(row[key]) >= String(value)));
    if (this.sumColumn) {
      if (!this.groupBy) return { data: [{ total: rows.reduce((sum, row) => sum + (Number(row[this.sumColumn]) || 0), 0) }], error: null };
      const groups = new Map();
      for (const row of rows) groups.set(row[this.groupBy], (groups.get(row[this.groupBy]) || 0) + (Number(row[this.sumColumn]) || 0));
      const data = [...groups].map(([value, total]) => ({ [this.groupBy]: value, total }));
      return { data: this.max === null ? data : data.slice(0, this.max), error: null };
    }
    if (this.op === 'update') {
      for (const row of rows) Object.assign(row, JSON.parse(JSON.stringify(this.patch)));
      return { data: this.cols ? rows.map(row => project(row, this.cols)) : [], error: null };
    }
    if (this.orderBy) {
      const { col, ascending } = this.orderBy;
      rows = [...rows].sort((a, b) => {
        const x = a[col]; const y = b[col];
        const cmp = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
        return ascending ? cmp : -cmp;
      });
    }
    if (this.max !== null) rows = rows.slice(0, this.max);
    return { data: rows.map(row => project(row, this.cols || '*')), error: null };
  }
}

class MockDb {
  constructor() { this.tables = new Map(); this.transactionTail = Promise.resolve(); }
  table(name) { if (!this.tables.has(name)) this.tables.set(name, []); return this.tables.get(name); }
  advisoryLock() { return Promise.resolve(); }
  transaction(work) {
    const running = this.transactionTail.then(() => work(this));
    this.transactionTail = running.then(() => undefined, () => undefined);
    return running;
  }
  from(name) {
    return {
        select: cols => new Query(this, name, 'select', { cols }),
        sum: (column, groupBy) => new Query(this, name, 'select').sum(column, groupBy),
      insert: row => new Query(this, name, 'insert', { row }),
      insertIfAbsent: (row, opts) => new Query(this, name, 'insertIfAbsent', { row, opts }),
      update: patch => new Query(this, name, 'update', { patch })
    };
  }
}

process.env.ADMIN_KEY = ADMIN_KEY;
globalThis.Deno = { env: { get: name => (name === 'ADMIN_KEY' ? ADMIN_KEY : undefined) } };

const { application } = await import('../functions/routes.mjs');

class BackendError extends Error {
  constructor(code, status) { super(code); this.code = code; this.status = status; }
}

const app = application({ db: new MockDb(), BackendError });

async function invoke(method, pathname, body) {
  const init = { method, headers: { origin: `http://localhost:${PORT}` } };
  if (body !== undefined) {
    init.headers['content-type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  const request = new Request(`http://localhost:${PORT}/functions/v1/app${pathname}`, init);
  try {
    return await app({ request });
  } catch (error) {
    if (error instanceof BackendError) return Response.json({ error: error.code }, { status: error.status });
    throw error;
  }
}

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://localhost:${PORT}`);
  try {
    if (url.pathname === '/functions/v1/app' || url.pathname.startsWith('/functions/v1/app/')) {
      const chunks = [];
      for await (const chunk of request) chunks.push(chunk);
      const init = { method: request.method, headers: { origin: `http://localhost:${PORT}` } };
      if (request.headers.authorization) init.headers.authorization = request.headers.authorization;
      if (request.headers['x-hookline-token']) init.headers['x-hookline-token'] = request.headers['x-hookline-token'];
      if (chunks.length) {
        init.body = Buffer.concat(chunks);
        init.headers['content-type'] = request.headers['content-type'] || 'application/json';
      }
      const forwarded = new Request(`http://localhost:${PORT}${url.pathname}${url.search}`, init);
      let result;
      try {
        result = await app({ request: forwarded });
      } catch (error) {
        if (!(error instanceof BackendError)) throw error;
        result = Response.json({ error: error.code }, { status: error.status });
      }
      response.writeHead(result.status, Object.fromEntries(result.headers));
      response.end(Buffer.from(await result.arrayBuffer()));
      return;
    }

    const relative = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
    const file = path.normalize(path.join(WEB, relative));
    if (!file.startsWith(WEB)) {
      response.writeHead(403).end('Forbidden');
      return;
    }
    const body = await readFile(file);
    response.writeHead(200, {
      'content-type': TYPES[path.extname(file)] || 'application/octet-stream',
      'cache-control': 'no-store'
    });
    response.end(body);
  } catch (error) {
    if (error.code === 'ENOENT') {
      response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Not found');
      return;
    }
    console.error(error);
    response.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' }).end('Server error');
  }
});

await invoke('GET', '/api/config');
await invoke('POST', '/api/admin/demo', { key: ADMIN_KEY, action: 'add' });

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Hookline dev server on http://localhost:${PORT}  (admin passcode: ${ADMIN_KEY})`);
});
