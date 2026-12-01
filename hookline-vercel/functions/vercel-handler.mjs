import { handle } from './index.mjs';
import { BackendError, errorResponse } from './vercel-backend.mjs';

export async function handleVercelRequest(req, res) {
  const protocol = req.headers['x-forwarded-proto'] || 'https';
  const host = req.headers.host || 'localhost';
  const incoming = new URL(req.url, `${protocol}://${host}`);
  const routedPath = incoming.searchParams.get('__hookline_path');
  if (routedPath !== null) {
    incoming.searchParams.delete('__hookline_path');
    const suffix = routedPath.replace(/^\/+/, '');
    incoming.pathname = `/functions/v1/app${suffix ? `/${suffix}` : ''}`;
  } else {
    incoming.pathname = incoming.pathname.replace(/^\/api\/app(?=\/|$)/, '/functions/v1/app');
  }
  const url = incoming.toString();

  try {
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (Array.isArray(value)) value.forEach(v => headers.append(key, v));
      else if (value !== undefined) headers.set(key, String(value));
    }
    const method = req.method || 'GET';
    const init = { method, headers };
    if (method !== 'GET' && method !== 'HEAD') {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      init.body = Buffer.concat(chunks);
      if (!headers.has('content-type')) headers.set('content-type', 'application/json');
      init.duplex = 'half';
    }
    const request = new Request(url, init);
    const response = await handle({ request });
    res.statusCode = response.status;
    response.headers.forEach((value, key) => res.setHeader(key, value));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    const response = error instanceof BackendError ? errorResponse(error) : errorResponse(error);
    res.statusCode = response.status;
    response.headers.forEach((value, key) => res.setHeader(key, value));
    res.end(Buffer.from(await response.arrayBuffer()));
  }
}
