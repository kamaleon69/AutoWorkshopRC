"""Prueba de navegador del buscador de manuales ("Buscar manual de taller").

Uso: python3 tests/e2e_manual_search.py <clon-de-vehicle-makes-models> [<carpeta de pdfjs-dist 3.11.174>]

Simula Tavily y archive.org con títulos y URLs REALES obtenidos el 10-12-2026 desde la
web publicada (Golf 3 Doors 1991, 1.9 TDI). El resto de servicios externos se bloquea.
"""
import functools
import io
import zipfile
import http.server
import json
import re
import sys
import threading
from pathlib import Path
from urllib.parse import urlparse, parse_qs

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parent.parent
DATA = Path(sys.argv[1]) / 'data' / 'json'
PDFJS = Path(sys.argv[2]) if len(sys.argv) > 2 else None


def make_pdf():
    from io import BytesIO
    from reportlab.pdfgen import canvas
    buf = BytesIO()
    c = canvas.Canvas(buf)
    for n in (1, 2, 3, 4, 5, 6):
        c.drawString(72, 760, f'VW Golf III 1991-1997 - Zahnriemen Seite {n}')
        c.showPage()
    c.save()
    return buf.getvalue()


PDF = make_pdf()


def make_pdf_text(lines):
    from io import BytesIO
    from reportlab.pdfgen import canvas
    buf = BytesIO()
    c = canvas.Canvas(buf)
    for l in lines:
        c.drawString(72, 760, l)
        c.showPage()
    c.save()
    return buf.getvalue()


# Mega: PDF cifrado con AES-CTR como en mega.nz (clave de 32 bytes en el enlace).
import base64, os
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
MEGA_PDF = make_pdf_text([f'VW Golf III 1993 Reparaturleitfaden Zahnriemen Seite {n}' for n in range(1, 13)])
_k = os.urandom(32)
_key = bytes(a ^ b for a, b in zip(_k[:16], _k[16:]))
MEGA_ENC = Cipher(algorithms.AES(_key), modes.CTR(_k[16:24] + bytes(8))).encryptor().update(MEGA_PDF)
MEGA_URL = 'https://mega.nz/file/AbCd1234#' + base64.urlsafe_b64encode(_k).decode().rstrip('=')
MEGA_FOLDER = json.loads((Path(__file__).resolve().parent / 'fixtures' / 'mega' / 'folder.json').read_text())
MEGA_FOLDER_URL = 'https://mega.nz/folder/FOLDERID#' + MEGA_FOLDER['folder_key_b64']
# MediaFire (vía el Worker): ZIP con un PDF de esquemas.
_zb = io.BytesIO()
with zipfile.ZipFile(_zb, 'w') as _z:
    _z.writestr('Golf3/Stromlaufplan Golf III.pdf', make_pdf_text(['VW Golf III Stromlaufplan Zahnriemen Relais'] * 3))
MF_ZIP = _zb.getvalue()
handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
handler.log_message = lambda *a: None
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{server.server_port}/index.html'

CART = 'Skip to content\nItem added to your cart\nView cart\n'
WEB = [  # (título, url, contenido bruto) — reales salvo el cuerpo, abreviado
    ('VW Golf III (A3, 1991-1998) Workshop & Repair Manuals | Best Books Compared', 'https://www.tmbbooks.com/en/autom_Vwrep19.html',
     '## VW Golf 3 & Vento - 4 cyl Petrol & Diesel (Feb 1992 - Mar 1998) | Haynes Service and Repair Manual\nHaynes Repair Manual covering the Volkswagen Golf 3 with removal and installation procedures, tightening torque tables and wiring diagrams.'),
    ('1991 VOLKSWAGEN Golf III 3 Doors OEM Service and Repair ...', 'https://factorymanuals.net/products/1991-volkswagen-golf-iii-3-doors-oem-service-and-repair-workshop-manual',
     CART + 'Volkswagen Golf III service and repair workshop manual: removal, installation, tightening torque, special tools.'),
    ('Step by step workshop manual for car repair Volkswagen Golf 1, diesel 1974-1984', 'https://www.vwmanual.ru/en/golf/1_d',
     'Volkswagen Golf workshop manual. Removal and installation. Tightening torque. Golf 1991 Golf 1995 menu.'),
    ('manual de taller y guía de tasaciones gt. volks - Compra venta en todocoleccion', 'https://www.todocoleccion.net/catalogos-coches-motos/manual-taller-guia-tasaciones-gt-volkswagen-enero-1994~x449168532',
     'Volkswagen Golf manual de taller 1994. desmontaje montaje par de apriete'),
    ('Auto Reparaturanleitungen & Werkstatthandbücher - VW Ve', 'https://www.kfz-verlag.de/vento-1991-1998/c-109.html',
     'VW Golf und Vento Werkstatthandbuch 1993. Ausbau Einbau Anzugsdrehmoment'),
    ('Volkswagen Golf Workshop, Service & Repair Manuals – Free Haynes Alternative', 'https://workshop-manuals.com/volkswagen/golf',
     'Volkswagen Golf workshop manual covering 1985 to 2020 models. Removal and installation of the timing belt, tightening torque values, special tools.'),
    # Ficticios (no proceden de la búsqueda real): página libre y PDF libre de la generación.
    ('VW Golf III 1991-1997 timing belt replacement - workshop manual', 'https://wiki.example.org/vw-golf-iii-timing-belt',
     '[Skip to content](#a)\n# VW Golf III timing belt - removal and installation\n1. Remove the engine cover.\n2. Slacken the tensioner. Tightening torque 20 Nm.\n3. Remove the belt. Special tools: T10020.'),
    # Ficticios: blog con documentos subidos por usuarios (Drive y Scribd) y blog de otra generación.
    ('Manual de taller VW Golf III 1991-1997 en PDF', 'https://mecanicavw.blogspot.com/2014/05/manual-taller-golf-iii.html',
     'Os dejo el manual de taller del Golf III (1991-1997) que me pasó un compañero del foro. Desmontaje y montaje, pares de apriete.\n'
     '[Descargar aquí](https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrSt/view?usp=sharing)\n[Compartir](https://www.facebook.com/sharer.php?u=x)\n'
     '[Ver en Scribd](https://www.scribd.com/document/123456789/Golf-III-taller)'),
    ('Manual de taller VW Golf II 1983-1991 PDF', 'https://otroblog.blogspot.com/golf-ii.html',
     'Manual de taller del Golf II 1983-1991. Desmontaje y montaje.\n[Descargar](https://drive.google.com/file/d/9ZyXwVuTsRqPoNmLkJiH/view)'),
    ('Descargas manual taller VW Golf III 1991-1997', 'https://foro-golf3.wordpress.com/descargas-taller',
     'Manual de taller del Golf III (1991-1997) compartido por los socios del foro. Desmontaje y montaje, pares de apriete.\n'
     f'[Mega]({MEGA_URL})\n[MediaFire](https://www.mediafire.com/file/abc123xyz/golf3.zip/file)\n[Carpeta Mega]({MEGA_FOLDER_URL})\n[PDF caido](https://caido.example.org/golf3-manual.pdf)'),
    ('VW Golf III 1991-1997 Reparaturleitfaden Zahnriemen (PDF)', 'https://docs.example.org/golf3-zahnriemen.pdf',
     'VW Golf III Reparaturleitfaden Zahnriemen Ausbau Einbau Anzugsdrehmoment 1993'),
]
ARCHIVE = [
    # Completo y libre (ficticio, con la forma de los de la colección "manuals").
    {'identifier': 'vw-golf-iii-1992-1997-workshop-manual', 'title': 'VW Golf III 1992-1997 Workshop Manual (all engines)', 'description': 'Complete workshop manual Golf III'},
    # Real: Haynes Golf & Vento 92-96, libro en préstamo (298 págs): manual de servicio, fuera.
    {'identifier': 'vwgolfvento9296s0000john', 'title': 'VW Golf and Vento (92-96) Service and Repair Manual', 'description': 'Haynes'},
    # Ficticio: manual técnico en préstamo.
    {'identifier': 'vwgolf3rlf0000vw', 'title': 'VW Golf III 1992-1997 Reparaturleitfaden', 'description': 'Werkstatthandbuch Golf III'},
    # Ficticio: "service manual" corto (300 págs): de servicio, fuera.
    {'identifier': 'golf3-service-1993', 'title': 'VW Golf III 1993 Service Manual', 'description': 'Golf III'},
    # Ficticio: título neutro, pero la portada es de un Haynes.
    {'identifier': 'golf3-repair-scan', 'title': 'VW Golf III 1993 Repair manual', 'description': 'Golf III'},
    {'identifier': 'manualzz-id-1092253', 'title': 'Volkswagen 1995 Volkswagen Golf III GL Repair manual', 'description': 'Golf III repair manual'},
    {'identifier': 'manualzilla-id-7410735', 'title': 'Volkswagen 1995 Volkswagen Golf III GL Repair manual', 'description': 'Golf III repair manual'},
    {'identifier': 'golf3-owners-1995', 'title': "Volkswagen Golf 1995 Owner's Manual", 'description': 'Golf III owners manual repair maintenance'},
    {'identifier': 'vwgolf1-1978', 'title': 'Volkswagen Golf 1974-1983 workshop manual', 'description': 'Golf I'},
]
state = {'tavily': 'ok', 'tavily_calls': 0}
results = []


def check(name, cond, info=''):
    results.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + (f' — {info}' if info and not cond else ''))


def route(r):
    url = r.request.url
    if url.startswith('http://127.0.0.1'):
        return r.continue_()
    m = re.match(r'https://raw\.githubusercontent\.com/gor3a/vehicle-makes-models/[0-9a-f]{40}/data/json/([a-z0-9\-]+\.json)$', url)
    if m:
        return r.fulfill(status=200, body=(DATA / m.group(1)).read_bytes(), headers={'access-control-allow-origin': '*'})
    cors = {'access-control-allow-origin': '*', 'content-type': 'application/json'}
    if url.startswith('https://api.tavily.com/'):
        state['tavily_calls'] += 1
        if state['tavily'] == 'down':
            return r.fulfill(status=429, body='{}')  # sin cabecera CORS, como el servicio real
        if url.endswith('/extract'):
            return r.fulfill(status=200, body=json.dumps({'results': []}), headers=cors)
        res = [{'title': t, 'url': u, 'content': raw[:200], 'raw_content': raw} for t, u, raw in WEB]
        return r.fulfill(status=200, body=json.dumps({'results': res}), headers=cors)
    if url == 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js' and PDFJS:
        return r.fulfill(status=200, body=(PDFJS.parent / 'jszip' / 'dist' / 'jszip.min.js').read_bytes(), headers={'content-type': 'text/javascript', 'access-control-allow-origin': '*'})
    if url.startswith('https://g.api.mega.co.nz/cs'):
        state.setdefault('mega_api', []).append(r.request.post_data)
        body = json.loads(r.request.post_data)[0]
        if body.get('a') == 'f':
            return r.fulfill(status=200, body=json.dumps([MEGA_FOLDER['listing']]), headers=cors)
        if body.get('a') == 'g' and body.get('n') in MEGA_FOLDER['content']:
            return r.fulfill(status=200, body=json.dumps([{'s': 999, 'g': 'https://gfs270n100.userstorage.mega.co.nz/fol/' + body['n']}]), headers=cors)
        return r.fulfill(status=200, body=json.dumps([{'s': len(MEGA_ENC), 'g': 'https://gfs270n100.userstorage.mega.co.nz/dl/xyz', 'at': 'x'}]), headers=cors)
    if url.startswith('https://gfs270n100.userstorage.mega.co.nz/fol/'):
        h = url.rsplit('/', 1)[1]
        return r.fulfill(status=200, body=bytes(base64.b64decode(MEGA_FOLDER['content'][h])), headers={'access-control-allow-origin': '*', 'content-type': 'application/octet-stream'})
    if url.startswith('https://gfs270n100.userstorage.mega.co.nz/dl/'):
        return r.fulfill(status=200, body=MEGA_ENC, headers={'access-control-allow-origin': '*', 'content-type': 'application/octet-stream'})
    if url.startswith('https://archive.org/wayback/available'):
        q = parse_qs(urlparse(url).query)['url'][0]
        if 'caido.example.org' in q:
            return r.fulfill(status=200, body=json.dumps({'archived_snapshots': {'closest': {'available': True, 'url': 'http://web.archive.org/web/2020id_/https://caido.example.org/golf3-manual.pdf'}}}), headers=cors)
        return r.fulfill(status=200, body=json.dumps({'archived_snapshots': {}}), headers=cors)
    if url.startswith('https://autoworkshoprc.rogercespe69.workers.dev/api/file'):
        target = parse_qs(urlparse(url).query)['url'][0]
        state.setdefault('proxy', []).append(target)
        if 'web.archive.org' in target and 'caido.example.org' in target:
            return r.fulfill(status=200, body=PDF, headers={'access-control-allow-origin': '*', 'access-control-expose-headers': 'X-RC-Filename', 'x-rc-filename': 'golf3-manual.pdf', 'content-type': 'application/octet-stream'})
        if 'caido.example.org' in target:
            return r.fulfill(status=404, body='{"error":"not found"}', headers=cors)
        if 'mediafire.com' in target:
            return r.fulfill(status=200, body=MF_ZIP, headers={'access-control-allow-origin': '*', 'access-control-expose-headers': 'X-RC-Filename, Content-Length', 'x-rc-filename': 'golf3.zip', 'content-type': 'application/octet-stream'})
        return r.fulfill(status=404, body='{"error":"not found"}', headers=cors)
    if url == 'https://caido.example.org/golf3-manual.pdf':
        return r.fulfill(status=404, body='')
    if url == 'https://docs.example.org/golf3-zahnriemen.pdf':
        return r.fulfill(status=200, body=PDF, headers={'access-control-allow-origin': '*', 'content-type': 'application/pdf'})
    if url.startswith('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/') and PDFJS:
        return r.fulfill(status=200, body=(PDFJS / 'build' / url.rsplit('/', 1)[1]).read_bytes(), headers={'content-type': 'text/javascript', 'access-control-allow-origin': '*'})
    if url.startswith('https://archive.org/embed/'):
        return r.fulfill(status=200, body='<html><body>visor archive.org</body></html>', headers={'content-type': 'text/html'})
    if url.startswith('https://archive.org/advancedsearch.php'):
        page = int(parse_qs(urlparse(url).query).get('page', ['1'])[0])
        docs = ARCHIVE if page == 1 else []
        return r.fulfill(status=200, body=json.dumps({'response': {'numFound': len(ARCHIVE), 'docs': docs}}), headers=cors)
    if url.startswith('https://archive.org/metadata/'):
        ident = url.rsplit('/', 1)[1]
        meta = {
            'vw-golf-iii-1992-1997-workshop-manual': ({'imagecount': '640'}, [{'name': 'golf3.pdf', 'size': '98000000'}]),
            'vwgolfvento9296s0000john': ({'imagecount': '298', 'access-restricted-item': 'true'}, [{'name': 'x.pdf', 'size': '37000000', 'private': 'true'}, {'name': 'x_encrypted.pdf', 'size': '37000000'}]),
            'vwgolf3rlf0000vw': ({'imagecount': '420', 'access-restricted-item': 'true'}, [{'name': 'y.pdf', 'size': '52000000', 'private': 'true'}, {'name': 'y_encrypted.pdf', 'size': '52000000'}]),
            'golf3-service-1993': ({'imagecount': '300'}, [{'name': 'svc.pdf', 'size': '40000000'}]),
            'golf3-repair-scan': ({'imagecount': '320'}, [{'name': 'scan.pdf', 'size': '61000000'}, {'name': 'scan_djvu.txt', 'size': '900000'}]),
        }.get(ident, ({}, [{'name': ident + '.pdf', 'size': '477394'}]))
        return r.fulfill(status=200, body=json.dumps({'server': 'ia800000.us.archive.org', 'dir': '/1/items/' + ident, 'metadata': {'title': ident, **meta[0]}, 'files': meta[1]}), headers=cors)
    if url.startswith('https://archive.org/download/golf3-repair-scan/scan_djvu.txt'):
        state['cover'] = r.request.headers.get('range')
        return r.fulfill(status=200, body='VW Golf & Jetta\nService and Repair Manual\n\u00a9 Haynes Publishing 1997', headers=cors)
    if url.startswith('https://ia800000.us.archive.org/fulltext/inside.php'):
        from urllib.parse import parse_qs as pq
        qs = pq(urlparse(url).query)
        state.setdefault('inside', []).append(qs['q'][0])
        found = {'timing belt': [(118, 'Timing belt - removal, inspection and refitting'), (119, 'Refit the timing belt')], 'Zahnriemen': [],
                 'filtro de aceite': [(50, 'Cambio del filtro de aceite y del aceite del motor'), (90, 'Filtro de aire: sustitucion del elemento')]}
        m = [{'text': t, 'par': [{'page': pg}]} for pg, t in found.get(qs['q'][0], [])]
        return r.fulfill(status=200, body=json.dumps({'matches': m}), headers=cors)
    return r.abort()


def run_search(page):
    page.locator('#rcFindManual').click()
    page.wait_for_function("!document.getElementById('rcFindManual').disabled", timeout=90000)
    return page.locator('#rcManualResults')


def cards(page):
    return page.eval_on_selector_all('#rcManualResults > details[data-rc-manual-rank]',
                                     "els=>els.map(e=>({t:e.querySelector('summary').textContent,r:+e.dataset.rcManualRank,a:e.dataset.rcAccess,n:e.querySelector('p')?.textContent||'',body:e.querySelector('.rc-read,.rc-doc-text')?.textContent||''}))")


with sync_playwright() as p:
    browser = p.chromium.launch()
    ctx = browser.new_context(viewport={'width': 1280, 'height': 900})
    ctx.route('**/*', route)
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL)
    page.wait_for_function("window.RCCatalog && rcCat.index", timeout=15000)
    page.evaluate("rcVehicleChooseBrand('Volkswagen')")
    expect(page.locator('#engineStatus')).to_contain_text('generaciones', timeout=20000)
    page.evaluate("""(()=>{const o=rcModelOptions('golf 1993').find(x=>x.value==='Golf · Golf 3 Doors (1991)');rcChooseModel(o);
      rcChooseEngine(rcEngineOptionsFor('').find(x=>x.value.includes('90 CV / 66 kW')))})()""")

    out = run_search(page)
    cs = cards(page)
    titles = [c['t'] for c in cs]
    check('descarta Golf I (1974-1984) web y archivo', not any('Golf 1' in t or '1974' in t for t in titles), titles)
    check('descarta manual del propietario', not any("Owner's" in t for t in titles), titles)
    check('descarta anuncio de todocoleccion', not any('todocoleccion' in t for t in titles))
    check('descarta página del Vento', not any('VW Ve' in t for t in titles))
    check('manual de dos espejos aparece una sola vez', page.locator('#rcManualResults details[data-rc-manual-rank]', has_text='Golf III GL').count() == 1)
    check('orden por relevancia (rangos no decrecientes)', [c['r'] for c in cs] == sorted(c['r'] for c in cs), [(c['r'], c['t'][:30]) for c in cs])
    check('primero el manual completo de acceso libre', bool(cs) and cs[0]['t'].startswith('VW Golf III 1992-1997 Workshop Manual') and '640 págs · manual completo' in cs[0]['t'], titles[:2])
    lend = page.locator('#rcManualResults > details[data-rc-lending]')
    check('fuera los manuales de servicio (Haynes en el título)', not any('Vento' in t for t in titles) and page.locator('#rcManualResults', has_text='Golf and Vento').count() == 0, titles)
    check('fuera los manuales de servicio (Haynes en la portada)', not any('1993 Repair manual' in t for t in titles) and state.get('cover') == 'bytes=0-6000', (titles, state.get('cover')))
    check('fuera el «Service Manual» corto (300 págs)', not any('1993 Service Manual' in t for t in titles), titles)
    unof = page.locator('#rcManualResults details[data-rc-unofficial]')
    srcs = unof.locator('iframe.rc-viewer').evaluate_all("els=>els.map(e=>e.dataset.src)")
    check('blog: documentos subidos (Drive y Scribd) aparecen como «No oficial»', sorted(srcs) == ['https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrSt/preview', 'https://www.scribd.com/embeds/123456789/content?start_page=1&view_mode=scroll'] and 'No oficial' in unof.first.locator('summary').inner_text(), srcs)
    unof.first.locator('summary').click()
    page.wait_for_timeout(300)
    check('pulsar un «No oficial» lo muestra en el visor de 01', page.locator('#rcManualView iframe.rc-viewer').get_attribute('src') in srcs and 'no oficial' in page.locator('#rcManualView').inner_text().lower(), page.locator('#rcManualView').inner_text()[:200])
    page.evaluate("rcCat.manualPinned=false;rcPickBest()")
    page.wait_for_function("!rcFiles.busy && ['mega-AbCd1234.pdf','Stromlaufplan Golf III.pdf','golf3_frenos.pdf','golf3-manual.pdf'].every(n=>rcFiles.items.some(i=>i.name===n)) && rcFiles.items.some(i=>/Motor.*correa\\.pdf/.test(i.name))", timeout=90000)
    check('carpeta MEGA anidada: el archivo lleva su subcarpeta en el nombre', page.evaluate("rcFiles.items.some(i=>/Motor/.test(i.name)&&/correa\\.pdf$/.test(i.name))"), page.evaluate("rcFiles.items.filter(i=>/correa/.test(i.name)).map(i=>i.name)"))
    dl = page.eval_on_selector_all('#rcManualResults details', "els=>els.filter(d=>/descargado de/.test(d.textContent)).map(d=>d.querySelector('summary').textContent)")
    check('Mega: descargado, descifrado y mostrado', any('MEGA' in t for t in dl), dl)
    check('MediaFire: descargado por el Worker, ZIP descomprimido', any('MediaFire' in t for t in dl) and any('mediafire' in x for x in state.get('proxy', [])), (dl, state.get('proxy')))
    names = page.evaluate("rcFiles.items.filter(i=>i.origin).map(i=>i.name+'|'+(i.numPages||0))")
    check('los descargados pasan por RC Files (PDF leído)', any(n.startswith('Stromlaufplan Golf III.pdf|3') for n in names) and any(n.endswith('.pdf|12') for n in names), names)
    check('los descargados no salen como «Tus archivos»', page.locator('#rcManualResults summary', has_text='Tus archivos').count() == 0)
    page.wait_for_function("!rcFiles.busy && rcFiles.items.filter(i=>i.origin).map(i=>i.name).includes('golf3_frenos.pdf') && rcFiles.items.filter(i=>i.origin).map(i=>i.name).includes('golf3-manual.pdf')", timeout=90000)
    fnames = page.evaluate("rcFiles.items.filter(i=>i.origin).map(i=>i.name)")
    check('MEGA (archivo suelto): se pidió el archivo correcto', any('AbCd1234' in c for c in state.get('mega_api', [])), state.get('mega_api'))
    check('carpeta de MEGA: los dos PDF descargados y descifrados', 'golf3_motor.pdf' in fnames and 'golf3_frenos.pdf' in fnames, fnames)
    check('enlace caido: recuperado de Wayback Machine', 'golf3-manual.pdf' in fnames and any('web.archive.org' in x and 'caido.example.org' in x for x in state.get('proxy', [])), (fnames, state.get('proxy')))
    # Caché: una segunda importación del mismo MediaFire no vuelve a pedir al Worker.
    before_proxy = len([x for x in state.get('proxy', []) if 'mediafire' in x])
    cached = page.evaluate("(async()=>{const u='https://www.mediafire.com/file/abc123xyz/golf3.zip/file';const c=await rcDocCache.get(u);const added=await rcImportRemote(u,'golf3');return {cachedLen:(c||[]).length, addedLen:added.length}})()")
    after_proxy = len([x for x in state.get('proxy', []) if 'mediafire' in x])
    check('caché: el documento descargado queda en IndexedDB', cached['cachedLen'] >= 1, cached)
    check('caché: reimportar no vuelve a descargar (Worker no llamado)', after_proxy == before_proxy, (before_proxy, after_proxy))
    n = page.evaluate("(async()=>{const c=[...document.querySelectorAll('#rcManualResults details[data-rc-unofficial]')].find(d=>d.querySelector('iframe[data-rc-download]'));const src=rcCardSource(c);const h=await rcFindInSource(src,[{lang:'en',term:'timing belt',level:'componente'}]);return [src.download,h.length]})()")
    check('02 con un Drive: intenta descargarlo para buscar dentro', n[0] and 'drive.google.com' in n[0] and n[0] in state.get('proxy', []), (n, state.get('proxy')))
    check('blog de otra generación (Golf II) fuera', not any('9ZyXwVuTsRqPoNmLkJiH' in x for x in srcs))
    check('los no oficiales van detrás de los oficiales', cs[0]['t'].startswith('VW Golf III 1992-1997 Workshop Manual'))
    lend_ok = lend.count() == 1 and 'Reparaturleitfaden' in lend.text_content() and lend.locator('a.rc-borrow').count() == 1 and lend.locator('iframe').count() == 0
    check('manual completo en préstamo, detrás y con botón de préstamo', lend_ok and cs[0]['t'] != lend.locator('summary').text_content(), titles)
    frag = page.locator('.rc-frag-box')
    check('el extracto de 17 páginas va a «Extractos»', frag.locator('details', has_text='Golf III GL').count() == 1 and not any('Golf III GL' in t for t in titles), titles)
    view = page.locator('#rcManualView')
    check('01 muestra el manual directamente (sin pulsar)', view.is_visible() and view.locator('iframe.rc-viewer').get_attribute('src') == 'https://archive.org/embed/vw-golf-iii-1992-1997-workshop-manual', view.inner_html()[:300])
    check('el manual mostrado se marca en la lista', page.locator('#rcManualResults details.rc-selected').count() == 1)
    # 02 enlazado con 01: elegir Motor › Distribución › Correa
    page.locator('#repairIndex summary', has_text='Motor').first.click()
    page.locator('#repairIndex details details summary', has_text='Distribución').first.click()
    page.locator('#repairIndex button', has_text='Correa').first.click()
    help_ = page.locator('#rcRepairHelp')
    expect(help_.locator('.rc-page-chip').first).to_be_visible(timeout=15000)
    htext = help_.inner_text()
    check('02 usa el vehículo y motor de 01', 'Volkswagen' in htext and 'Golf' in htext and '1.8L' in htext and 'Cilindrada' in htext, htext[:600])
    check('02 busca la reparación en el manual de 01 (en inglés: timing belt)', 'timing belt' in state.get('inside', []) and '«timing belt» aparece en 2 páginas' in htext, (state.get('inside'), htext[:300]))
    check('02 muestra el manual directamente en la página de la reparación', help_.locator('iframe.rc-viewer').get_attribute('src') == 'https://archive.org/embed/vw-golf-iii-1992-1997-workshop-manual#page/n117/mode/1up/search/timing%20belt')
    help_.locator('.rc-page-chip', has_text='pág 119').click()
    page.wait_for_timeout(300)
    check('cambiar de página sin enlaces', '#page/n118/' in (help_.locator('iframe.rc-viewer').get_attribute('src') or ''))
    rel = page.evaluate("""async()=>{
      const card=[...document.querySelectorAll('#rcManualResults details')].find(d=>/Workshop Manual/.test(d.textContent)&&!d.dataset.rcUnofficial&&!d.dataset.rcLending);
      const src=rcCardSource(card);
      const h=await rcFindInSource(src,[{lang:'es',term:'filtro de aceite',level:'componente'}]);
      return h.map(x=>x.page);
    }""")
    check('02: la relevancia descarta el match flojo (solo «filtro»)', rel == [50], rel)
    page.locator('#rcManualResults details[data-rc-lending] > summary').click()
    page.wait_for_timeout(300)
    check('elegir otro manual de la lista lo muestra en el visor', 'Pedir prestado' in view.inner_text() and page.locator('#rcManualResults details[data-rc-lending]').evaluate('e=>e.classList.contains("rc-selected")&&!e.open'))
    check('resto de visores sin cargar hasta abrirlos', page.eval_on_selector_all('#rcManualResults details:not([open]) iframe.rc-viewer[src]', 'e=>e.length') == 0)
    wiki = frag.locator('details', has_text='timing belt replacement')
    check('página web suelta en «Extractos», con su texto completo', wiki.count() == 1 and wiki.locator('.rc-read').text_content().startswith('VW Golf III timing belt - removal'))
    pdfcard = frag.locator('details', has_text='Reparaturleitfaden Zahnriemen')
    check('PDF web de 6 págs marcado como extracto', pdfcard.count() == 1 and '6 págs · extracto' in pdfcard.locator('summary').text_content())
    check('PDF de otra web encontrado', pdfcard.count() == 1)
    if pdfcard.count():
        frag.evaluate('e=>{e.open=true}')
        pdfcard.evaluate('e=>{e.open=true}')
        pdfcard.locator('.rc-pdf canvas').first.wait_for(timeout=20000)
        check('PDF dibujado con pdf.js (4 de 6 páginas)', pdfcard.locator('.rc-pdf canvas').count() == 4)
        pdfcard.locator('.rc-pdf-more').click()
        page.wait_for_function("document.querySelectorAll('#rcManualResults .rc-pdf canvas').length===6", timeout=20000)
        check('"Ver más páginas" carga el resto', pdfcard.locator('.rc-pdf canvas').count() == 6)
        pdfcard.screenshot(path=str(ROOT / 'tests' / 'screenshots' / 'pdf-integrado.png'))
    summary = out.locator(':scope > p.rc-status').inner_text()
    check('resumen claro: completos, préstamo y extractos', summary.startswith(f'{len(cs)} manuales de reparación de tu modelo') and '1 completo para leer aquí' in summary and '1 en préstamo' in summary and 'extractos sueltos' in summary, summary)
    visible = [c.evaluate("e=>e.tagName+'.'+e.className") for c in out.locator(':scope > *').all()]
    check('vista limpia: estado, manuales, extractos y detalles plegados', all(v.split('.')[0] in ('P', 'DETAILS') for v in visible) and visible[-1] == 'DETAILS.rc-diag-box' and 'DETAILS.rc-frag-box' in visible and not page.locator('.rc-diag-box').evaluate('e=>e.open'), visible)
    diag = out.text_content()
    check('detalles explican los descartes', 'No mostrados' in diag and 'de pago o tienda' in diag, diag[-300:])
    check('importar manual dentro de los detalles', page.locator('.rc-diag-box details', has_text='Importar manual').count() == 1)
    check('distintivo de tipo en cada tarjeta', all(page.locator('#rcManualResults > details[data-rc-manual-rank] > summary .rc-badge').count() == len(cs) for _ in [0]))
    page.locator('#rcManualResults').screenshot(path=str(ROOT / 'tests' / 'screenshots' / 'buscador-limpio.png'))

    # Límite de Tavily: aviso claro y sin reintentos durante la pausa
    state['tavily'] = 'down'
    page.evaluate("rcWebCache.clear()")
    run_search(page)
    calls = state['tavily_calls']
    txt = page.locator('#rcManualResults').inner_text()
    check('límite de Tavily: aviso en los detalles', 'límite de uso' in page.locator('.rc-diag-box').text_content().lower())
    check('límite de Tavily: el archivo sigue dando resultados', any('Workshop Manual' in c['t'] for c in cards(page)))
    run_search(page)
    check('límite de Tavily: no reintenta durante la pausa', state['tavily_calls'] == calls, f"{calls} → {state['tavily_calls']}")
    check('sin errores de JavaScript', not errors, '; '.join(errors))
    page.screenshot(path=str(ROOT / 'tests' / 'screenshots' / 'buscador-manuales.png'), full_page=True)
    browser.close()

server.shutdown()
failed = [r for r in results if not r[1]]
print(f'\n{len(results) - len(failed)}/{len(results)} comprobaciones superadas')
sys.exit(1 if failed else 0)
