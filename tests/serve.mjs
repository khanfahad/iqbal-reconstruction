// Minimal static server that mimics the Cloudflare Workers asset config in
// wrangler.jsonc: serve files from the build output, and for any path that is
// not a file fall back to index.html ("single-page-application"), with the
// caching rules of public/_headers.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json',
  '.txt': 'text/plain', '.woff2': 'font/woff2', '.woff': 'font/woff',
};

/**
 * `missing(pathname)` says which files the server does not have yet. Cloudflare then sends
 * the start page in their place, to be kept for a year like every answer under /assets/.
 */
export function serve(root, port = 0, missing = () => false) {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    let file = path.join(root, decodeURIComponent(url.pathname));
    if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
    if (missing(url.pathname)) file = path.join(root, 'index.html');
    else if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      const idx = path.join(file, 'index.html');
      file = fs.existsSync(idx) ? idx : path.join(root, 'index.html');
    }
    res.writeHead(200, {
      'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream',
      'cache-control': url.pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=0, must-revalidate',
    });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)));
}
