/* ==========================================================================
   MollemYar web — zero-dependency static file server
   Serves the app over HTTP so SQLite WASM and IndexedDB work correctly.
   ========================================================================== */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

const ROOT = __dirname;
const HOST = process.env.HOST || '127.0.0.1';
const BASE_PORT = Number(process.env.PORT) || 4173;
const OPEN_BROWSER = process.env.NO_OPEN !== '1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
};

function safePath(urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath.split('?')[0].split('#')[0]);
  } catch (e) {
    return null;
  }
  const clean = path.normalize(decoded).replace(/^([/\\])+/, '');
  const full = path.resolve(ROOT, clean || 'index.html');
  if (full !== ROOT && !full.startsWith(ROOT + path.sep)) return null;
  return full;
}

function send(res, status, body, headers) {
  res.writeHead(status, Object.assign({
    'Cache-Control': 'no-store, must-revalidate',
    'X-Content-Type-Options': 'nosniff',
    'X-Mollemyar': '1',
  }, headers || {}));
  res.end(body);
}

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    send(res, 405, 'Method Not Allowed', { 'Content-Type': 'text/plain; charset=utf-8' });
    return;
  }

  let target = safePath(req.url === '/' ? '/index.html' : req.url);
  if (!target) {
    send(res, 403, 'Forbidden', { 'Content-Type': 'text/plain; charset=utf-8' });
    return;
  }

  fs.stat(target, (err, stat) => {
    if (!err && stat.isDirectory()) {
      target = path.join(target, 'index.html');
    }
    fs.readFile(target, (readErr, data) => {
      if (readErr) {
        // SPA fallback for unknown extension-less routes
        if (!path.extname(target)) {
          fs.readFile(path.join(ROOT, 'index.html'), (e2, html) => {
            if (e2) { send(res, 404, 'Not Found'); return; }
            send(res, 200, html, { 'Content-Type': MIME['.html'] });
          });
          return;
        }
        send(res, 404, 'Not Found', { 'Content-Type': 'text/plain; charset=utf-8' });
        return;
      }
      const ext = path.extname(target).toLowerCase();
      const type = MIME[ext] || 'application/octet-stream';
      const headers = { 'Content-Type': type };
      if (req.method === 'HEAD') {
        res.writeHead(200, headers);
        res.end();
        return;
      }
      send(res, 200, data, headers);
    });
  });
});

function openBrowser(url) {
  if (!OPEN_BROWSER) return;
  const cmd = process.platform === 'win32'
    ? `start "" "${url}"`
    : process.platform === 'darwin'
      ? `open "${url}"`
      : `xdg-open "${url}"`;
  exec(cmd, () => {});
}

function probeExisting(port, done) {
  const req = http.get({ host: HOST, port, path: '/', timeout: 900 }, (res) => {
    let body = '';
    res.setEncoding('utf8');
    res.on('data', (chunk) => { if (body.length < 16384) body += chunk; });
    res.on('end', () => {
      done(res.headers['x-mollemyar'] === '1' || body.includes('assets/vendor/sql-wasm.js'));
    });
  });
  req.on('timeout', () => { req.destroy(); done(false); });
  req.on('error', () => done(false));
}

function listen(port, attempt) {
  server.once('error', (err) => {
    if (err && err.code === 'EADDRINUSE' && attempt === 0) {
      // A MollemYar instance may already be running: reuse its origin so the
      // browser's IndexedDB (SQLite file) stays available.
      probeExisting(port, (isOurs) => {
        if (isOurs) {
          const url = `http://${HOST}:${port}/`;
          console.log('\n  معلم‌یار از قبل در حال اجراست: ' + url);
          openBrowser(url);
          setTimeout(() => process.exit(0), 250);
        } else {
          listen(port + 1, attempt + 1);
        }
      });
    } else if (err && err.code === 'EADDRINUSE' && attempt < 20) {
      listen(port + 1, attempt + 1);
    } else {
      console.error('\n  خطا در اجرای سرور:', err.message);
      console.error('  اگر پورت مشغول است، متغیر PORT را تغییر دهید.\n');
      process.exit(1);
    }
  });
  server.listen(port, HOST, () => {
    const url = `http://${HOST}:${port}/`;
    console.log('');
    console.log('  ┌────────────────────────────────────────────┐');
    console.log('  │            معلم‌یار · نسخهٔ وب              │');
    console.log('  └────────────────────────────────────────────┘');
    console.log('');
    console.log('  آدرس برنامه:  ' + url);
    console.log('  برای بستن:     Ctrl + C');
    console.log('');
    console.log('  داده‌ها فقط روی همین دستگاه (مرورگر) ذخیره می‌شوند.');
    console.log('');
    openBrowser(url);
  });
}

listen(BASE_PORT, 0);
