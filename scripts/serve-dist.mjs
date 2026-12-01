// Serves dist/ with the same security headers as nginx, for testing the CSP and
// running Lighthouse without Docker. Headers are read from
// docker/security-headers.conf, so the two cannot drift apart.
// Usage: npm run build && node scripts/serve-dist.mjs [port]   (default 8080)
import { createServer } from 'node:http';
import { readFileSync, statSync, createReadStream } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const root = resolve('dist');
const port = Number(process.argv[2] ?? 8080);

const securityHeaders = [
  ...readFileSync('docker/security-headers.conf', 'utf8').matchAll(/^add_header\s+(\S+)\s+"(.*)"\s+always;/gm),
].map(([, name, value]) => [name, value]);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.xml': 'text/xml',
  '.txt': 'text/plain',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
};
const COMPRESSIBLE = /^(text\/|application\/(javascript|json|xml)|image\/svg)/;

// Mirrors the $cache_control map in docker/nginx.conf.
function cacheControl(path) {
  if (path.startsWith('/_astro/')) return 'public, max-age=31536000, immutable';
  if (path.startsWith('/fonts/') || /\.(png|svg|ico)$/.test(path)) return 'public, max-age=2592000';
  if (path.startsWith('/pagefind/') || /\.(js|xml|txt)$/.test(path)) return 'public, max-age=3600';
  return 'public, max-age=300, must-revalidate';
}

function resolveFile(urlPath) {
  const safe = normalize(decodeURIComponent(urlPath)).replace(/^(\.\.[/\\])+/, '');
  const full = join(root, safe);
  if (!full.startsWith(root)) return null;
  try {
    const st = statSync(full);
    if (st.isFile()) return full;
    if (st.isDirectory()) {
      const index = join(full, 'index.html');
      if (statSync(index).isFile()) return index;
    }
  } catch {}
  return null;
}

createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const path = url.pathname;
  for (const [name, value] of securityHeaders) res.setHeader(name, value);

  // nginx-style trailing slash redirect for directories.
  if (!path.endsWith('/') && !extname(path) && resolveFile(path + '/')) {
    res.writeHead(301, { Location: path + '/' + url.search });
    return res.end();
  }

  let file = resolveFile(path);
  let status = 200;
  if (!file) {
    file = join(root, '404.html');
    status = 404;
  }
  const type = TYPES[extname(file)] ?? 'application/octet-stream';
  res.setHeader('Content-Type', type);
  res.setHeader('Cache-Control', status === 404 ? 'no-store' : cacheControl(path));

  if (COMPRESSIBLE.test(type) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '')) {
    res.writeHead(status, { 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' });
    return res.end(gzipSync(readFileSync(file)));
  }
  res.writeHead(status);
  createReadStream(file).pipe(res);
}).listen(port, '127.0.0.1', () => {
  console.log(`dist/ on http://127.0.0.1:${port} with ${securityHeaders.length} security headers`);
});
