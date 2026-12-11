// /api/file del Worker: solo la web, solo servicios de archivos o extensiones de documento, nunca HTML.
import test from 'node:test';
import assert from 'node:assert/strict';

const calls = [];
globalThis.caches = {default: {match: async () => null, put: async () => {}}};
const {default: worker} = await import('../worker.js');
const env = {ASSETS: {fetch: async () => new Response('asset')}};
const ORIGIN = 'https://kamaleon69.github.io';
const req = (url, origin = ORIGIN) => new Request('https://w.example/api/file?url=' + encodeURIComponent(url), {headers: origin ? {Origin: origin} : {}});
function mockFetch(map) {
  globalThis.fetch = async (u) => {
    const url = String(u instanceof Request ? u.url : u);
    calls.push(url);
    for (const [re, make] of map) if (re.test(url)) { const r = make(url); Object.defineProperty(r, 'url', {value: url}); return r; }
    return new Response('no', {status: 404});
  };
}

test('rechaza otros orígenes, URLs no admitidas y páginas HTML', async () => {
  mockFetch([[/example\.org\/page$/, () => new Response('<html>', {headers: {'content-type': 'text/html'}})]]);
  assert.equal((await worker.fetch(req('https://x.example.org/a.pdf', 'https://evil.example'), env)).status, 403);
  assert.equal((await worker.fetch(req('https://x.example.org/page'), env)).status, 400);
  assert.equal((await worker.fetch(req('http://x.example.org/a.pdf'), env)).status, 400);
  assert.equal((await worker.fetch(req('https://127.0.0.1/a.pdf'), env)).status, 400);
  mockFetch([[/a\.pdf$/, () => new Response('<html>login</html>', {headers: {'content-type': 'text/html'}})]]);
  assert.equal((await worker.fetch(req('https://x.example.org/a.pdf'), env)).status, 422);
});

test('PDF de un blog: se reenvía con CORS y nombre', async () => {
  mockFetch([[/manual\.pdf$/, () => new Response('%PDF-1.4 x', {headers: {'content-type': 'application/pdf', 'content-length': '10'}})]]);
  const r = await worker.fetch(req('https://blog.example.org/files/manual.pdf'), env);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('access-control-allow-origin'), ORIGIN);
  assert.equal(decodeURIComponent(r.headers.get('x-rc-filename')), 'manual.pdf');
  assert.equal(await r.text(), '%PDF-1.4 x');
});

test('MediaFire: lee la página y sigue el enlace de descarga', async () => {
  calls.length = 0;
  mockFetch([
    [/www\.mediafire\.com\/file\//, () => new Response('<a id="downloadButton" href="https://download1234.mediafire.com/abc/golf3.zip">Download</a>', {headers: {'content-type': 'text/html'}})],
    [/download1234\.mediafire\.com/, () => new Response('PK\x03\x04', {headers: {'content-type': 'application/zip', 'content-disposition': 'attachment; filename="golf3.zip"'}})],
  ]);
  const r = await worker.fetch(req('https://www.mediafire.com/file/abc/golf3.zip/file'), env);
  assert.equal(r.status, 200);
  assert.equal(decodeURIComponent(r.headers.get('x-rc-filename')), 'golf3.zip');
  assert.ok(calls.some(c => c.startsWith('https://download1234.mediafire.com/')));
});

test('Wayback Machine (web.archive.org) permitido para recuperar enlaces caídos', async () => {
  mockFetch([[/web\.archive\.org/, () => new Response('%PDF x', {headers: {'content-type': 'application/pdf'}})]]);
  const r = await worker.fetch(req('https://web.archive.org/web/2020id_/https://caido.example.org/m.pdf'), env);
  assert.equal(r.status, 200);
  assert.equal(await r.text(), '%PDF x');
});

test('Google Drive y Dropbox: enlace de descarga directa; archivos de más de 150 MB, fuera', async () => {
  calls.length = 0;
  mockFetch([[/drive\.usercontent|dropbox/, () => new Response('%PDF', {headers: {'content-type': 'application/pdf'}})]]);
  assert.equal((await worker.fetch(req('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOp/view?usp=sharing'), env)).status, 200);
  assert.ok(calls.some(c => c.startsWith('https://drive.usercontent.google.com/download?id=1AbCdEfGhIjKlMnOp&export=download&confirm=t')));
  await worker.fetch(req('https://www.dropbox.com/s/abc/manual.pdf?dl=0'), env);
  assert.ok(calls.some(c => /dropbox\.com\/s\/abc\/manual\.pdf\?dl=1/.test(c)));
  mockFetch([[/big\.pdf$/, () => new Response('x', {headers: {'content-type': 'application/pdf', 'content-length': String(200e6)}})]]);
  assert.equal((await worker.fetch(req('https://x.example.org/big.pdf'), env)).status, 413);
});

test('pixeldrain: enlace directo de su API', async () => {
  calls.length = 0;
  mockFetch([[/pixeldrain\.com\/api\/file\//, () => new Response('%PDF x', {headers: {'content-type': 'application/pdf'}})]]);
  const r = await worker.fetch(req('https://pixeldrain.com/u/Ab12Cd34'), env);
  assert.equal(r.status, 200);
  assert.ok(calls.some(c => c === 'https://pixeldrain.com/api/file/Ab12Cd34?download'));
});

test('página de descarga genérica: sigue el botón de descarga (un salto, re-validado)', async () => {
  mockFetch([
    [/blog\.example\.org\/descargas\.pdf$/, () => new Response('<html><a class="btn" href="https://cdn.example.org/golf3.pdf" download>Descargar</a></html>', {headers: {'content-type': 'text/html'}})],
    [/cdn\.example\.org\/golf3\.pdf$/, () => new Response('%PDF x', {headers: {'content-type': 'application/pdf', 'content-disposition': 'attachment; filename="golf3.pdf"'}})],
  ]);
  const r = await worker.fetch(req('https://blog.example.org/descargas.pdf'), env);
  // la URL pedida termina en .pdf (permitida), pero devuelve HTML → se rastrea el enlace real
  assert.equal(r.status, 200);
  assert.equal(await r.text(), '%PDF x');
});

test('página sin enlace de descarga real → 422 (no es un archivo)', async () => {
  mockFetch([[/blog\.example\.org/, () => new Response('<html>Inicia sesión para descargar</html>', {headers: {'content-type': 'text/html'}})]]);
  const r = await worker.fetch(req('https://blog.example.org/manual.pdf'), env);
  assert.equal(r.status, 422);
});

test('gofile.io: cuenta de invitado, listado y descarga directa con cookie', async () => {
  calls.length = 0;
  const headersSeen = [];
  globalThis.fetch = async (u, opts = {}) => {
    const url = String(u instanceof Request ? u.url : u);
    calls.push(url); headersSeen.push([url, opts.method || 'GET', (opts.headers && (opts.headers.Cookie || opts.headers.Authorization)) || '']);
    if (/api\.gofile\.io\/accounts/.test(url)) return new Response(JSON.stringify({data: {token: 'TKN'}}), {});
    if (/gofile\.io\/dist\/js\/global\.js/.test(url)) return new Response('var x; appdata.wt = "WT123"; more', {});
    if (/api\.gofile\.io\/contents\/ABC123/.test(url)) return new Response(JSON.stringify({data: {children: {k1: {type: 'file', link: 'https://store1.gofile.io/download/abc/golf.pdf'}}}}), {});
    const r = new Response('%PDF x', {headers: {'content-type': 'application/pdf', 'content-disposition': 'attachment; filename="golf.pdf"'}});
    Object.defineProperty(r, 'url', {value: url}); return r;
  };
  const r = await worker.fetch(req('https://gofile.io/d/ABC123'), env);
  assert.equal(r.status, 200);
  assert.ok(calls.some(c => c === 'https://api.gofile.io/contents/ABC123?wt=WT123'), 'usa el wt extraído');
  const dl = headersSeen.find(h => h[0] === 'https://store1.gofile.io/download/abc/golf.pdf');
  assert.ok(dl && /accountToken=TKN/.test(dl[2]), 'descarga con la cookie de la cuenta');
});
