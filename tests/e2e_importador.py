"""Prueba de navegador del importador de archivos (RC Files).

Uso: python3 tests/e2e_importador.py <clon de vehicle-makes-models> <node_modules con jszip, mammoth, pdf-lib y pdfjs-dist@3.11.174>

ZIP de prueba (tests/fixtures/importador): 20 fotos de páginas numeradas y desordenadas (falta la 0007,
mezcla .JPG/.jpg, un duplicado, basura __MACOSX), un ZIP anidado con un PDF de taller en alemán y una
ficha técnica en Word con el VIN; más un .rar no admitido. El OCR se sustituye por un doble de prueba que
devuelve el texto de cada página (window.rcOcrEngine), porque Tesseract no puede descargarse aquí.
"""
import functools, http.server, io, json, re, sys, threading, zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parent.parent
DATA = Path(sys.argv[1]) / 'data' / 'json'
NM = Path(sys.argv[2])
FX = ROOT / 'tests' / 'fixtures' / 'importador'
LIBS = {
    'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js': NM / 'jszip/dist/jszip.min.js',
    'https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js': NM / 'mammoth/mammoth.browser.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js': NM / 'pdf-lib/dist/pdf-lib.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js': NM / 'pdfjs-dist/build/pdf.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js': NM / 'pdfjs-dist/build/pdf.worker.min.js',
}
handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
handler.log_message = lambda *a: None
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{server.server_port}/index.html'
results = []


def check(name, cond, info=''):
    results.append((name, bool(cond)))
    print(('PASS ' if cond else 'FAIL ') + name + (f' — {info}' if info and not cond else ''))


def route(r):
    url = r.request.url
    if url.startswith('http://127.0.0.1'):
        return r.continue_()
    if url in LIBS:
        return r.fulfill(status=200, body=LIBS[url].read_bytes(), headers={'content-type': 'text/javascript', 'access-control-allow-origin': '*'})
    m = re.match(r'https://raw\.githubusercontent\.com/gor3a/vehicle-makes-models/[0-9a-f]{40}/data/json/([a-z0-9\-]+\.json)$', url)
    if m:
        return r.fulfill(status=200, body=(DATA / m.group(1)).read_bytes(), headers={'access-control-allow-origin': '*'})
    return r.abort()


STUB = json.loads((FX / 'ocr_stub.json').read_text(encoding='utf8'))
INIT = """window.__ocrTexts=%s;window.__ocrCalls=0;
window.rcOcrEngine=async b=>{window.__ocrCalls++;const t=window.__ocrTexts[String(b.size)]||'';
 return {text:t,words:t.split(/\\s+/).filter(Boolean).map((w,i)=>({t:w,x0:40+i*30,y0:30,x1:60+i*30,y1:52}))}};""" % json.dumps(STUB, ensure_ascii=False)

with sync_playwright() as p:
    browser = p.chromium.launch()
    ctx = browser.new_context(viewport={'width': 1280, 'height': 900}, accept_downloads=True)
    ctx.route('**/*', route)
    ctx.add_init_script(INIT)
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL)
    page.wait_for_function('window.RCFiles && document.getElementById("rcFiles") && rcCat.index', timeout=15000)
    page.locator('#rcFiles > summary').click()
    st = page.locator('#rcFilesStatus')

    page.set_input_files('#rcFilesInput', [str(FX / 'manual_prueba.zip'), str(FX / 'otro_formato.rar')])
    expect(st).to_contain_text('archivos añadidos', timeout=60000)
    status = st.inner_text()
    check('ZIP (y ZIP anidado) descomprimido: 23 archivos', status.startswith('23 archivos añadidos'), status)
    check('formato no admitido avisado (.rar)', '.rar' in status and 'RAR' in status, status)
    summ = page.locator('#rcFilesSummary').inner_text()
    check('duplicado detectado', '1 duplicado (no se repite)' in summ, summ)
    check('desorden detectado', 'estaban desordenados' in summ, summ)
    check('página que falta en la numeración (0007)', re.search(r'Falta 1 página.*: 7\.', summ) is not None, summ)
    check('VIN detectado en el Word', 'WVWZZZ1HZSW123456' in summ, summ)

    page.fill('#rcFilesSearch', 'zahnriemen spannrolle')
    page.wait_for_timeout(400)
    res = page.locator('#rcFilesResults').inner_text()
    check('búsqueda en el PDF (alemán)', 'Reparaturleitfaden_Zahnriemen.pdf · pág 1' in res, res)
    page.fill('#rcFilesSearch', 'pastillas freno')
    page.wait_for_timeout(400)
    check('antes del OCR las fotos no se pueden buscar (y lo dice)', 'fotos sin OCR' in page.locator('#rcFilesResults').inner_text())

    # OCR (doble de prueba)
    page.locator('#rcFilesOcr').click()
    expect(st).to_contain_text('OCR terminado', timeout=60000)
    check('OCR de las 20 fotos', page.evaluate('window.__ocrCalls') == 20, page.evaluate('window.__ocrCalls'))
    page.locator('#rcFilesList > summary').click()
    dirs = page.locator('.rc-list-dir').all_inner_texts()
    check('fotos agrupadas por sección (11 Motor, 34 Frenos)', any(d.endswith('11 Motor') for d in dirs) and any(d.endswith('34 Frenos') for d in dirs), dirs)
    items = page.locator('.rc-list-item').all_inner_texts()
    check('orden del escaneo con código de página en el nombre', items[:3] == ['0001 - pág 11-1.jpg', '0002 - pág 11-2.jpg', '0003 - pág 11-3.jpg'], items[:4])
    page.fill('#rcFilesSearch', 'pastillas freno')
    page.wait_for_timeout(400)
    hits = page.locator('#rcFilesResults .rc-hit')
    check('tras el OCR, la búsqueda encuentra las 11 páginas de frenos', hits.count() == 11, hits.count())
    hits.first.click()
    expect(page.locator('#rcFilesViewer img')).to_be_visible(timeout=5000)
    check('resultados en el orden del manual', page.locator('#rcFilesResults .rc-hit b').first.inner_text().startswith('0011'))
    check('OCR sin pendientes tras terminar', page.locator('#rcFilesOcr').is_hidden())
    check('visor muestra la página dentro de la web', page.locator('#rcFilesViewer img').evaluate('i=>i.complete&&i.naturalWidth===600'))

    # Descargas
    with page.expect_download() as d:
        page.locator('#rcFilesZip').click()
    zpath = d.value.path()
    z = zipfile.ZipFile(zpath)
    names = [n for n in z.namelist() if not n.endswith('/')]
    check('ZIP ordenado: índice + 22 archivos sin duplicado', len(names) == 23 and names[0].endswith('00 - Índice.txt'), names[:3])
    idx = z.read(names[0]).decode('utf8')
    check('índice avisa de la página que falta', 'falta 1 página' in idx and ': 7.' in idx, idx[:300])
    seqn = [n.split('/')[-1] for n in names if '/Páginas escaneadas/' in n]
    check('páginas en orden y con extensión unificada', seqn[:2] == ['0001 - pág 11-1.jpg', '0002 - pág 11-2.jpg'] and all(s.endswith('.jpg') for s in seqn) and len(seqn) == 20, seqn[:3])
    check('el PDF y el Word van a su categoría', any('Distribución/' in n and n.endswith('Reparaturleitfaden Zahnriemen.pdf') for n in names) and any('Documentación del vehículo/' in n and n.endswith('.docx') for n in names), [n for n in names if not '/Páginas escaneadas/' in n])
    with page.expect_download() as d:
        page.locator('#rcFilesPdf').click()
    from pypdf import PdfReader
    pdf = PdfReader(d.value.path())
    check('PDF combinado: 20 fotos + 2 páginas del PDF', len(pdf.pages) == 22, len(pdf.pages))
    check('PDF buscable (texto del OCR)', 'pastillas' in (pdf.pages[12].extract_text() or ''), pdf.pages[12].extract_text()[:80])
    check('PDF en orden (primera página 11-1)', '11-1' in (pdf.pages[0].extract_text() or ''))

    # Integración con «Buscar manual de taller»
    page.evaluate("rcVehicleChooseBrand('Volkswagen')")
    expect(page.locator('#engineStatus')).to_contain_text('generaciones', timeout=20000)
    page.evaluate("""(()=>{rcChooseModel(rcModelOptions('golf 1993').find(x=>x.value==='Golf · Golf 3 Doors (1991)'));rcChooseEngine(rcEngineOptionsFor('').find(x=>x.value.includes('90 CV')))})()""")
    page.evaluate("document.getElementById('rcFindManual').click()")
    card = page.locator('#rcManualResults > details[data-rc-manual-rank="-1"]')
    expect(card).to_have_count(1, timeout=5000)
    check('«Buscar manual de taller» muestra primero tus archivos', 'Tus archivos: 2 documentos de reparación' in card.text_content() and 'Manual escaneado · 20 páginas (faltan 1)' in card.text_content() and page.locator('#rcManualResults > details[data-rc-manual-rank]').first.get_attribute('data-rc-manual-rank') == '-1')
    mv = page.locator('#rcManualView')
    expect(mv.locator('img.rc-files-img')).to_be_visible(timeout=5000)
    check('01 muestra tu manual escaneado directamente, con páginas', 'Manual escaneado' in mv.inner_text() and 'página 1 de 20' in mv.inner_text(), mv.inner_text()[:200])
    # 02: Frenos › Freno de servicio › Pastillas → páginas de tus archivos
    page.locator('#repairIndex summary', has_text='Frenos').first.click()
    page.locator('#repairIndex details details summary', has_text='Freno de servicio').first.click()
    page.locator('#repairIndex button', has_text='Pastillas').first.click()
    hp = page.locator('#rcRepairHelp')
    expect(hp.locator('.rc-page-chip').first).to_be_visible(timeout=10000)
    check('02 encuentra la reparación en tu manual escaneado', hp.locator('.rc-page-chip').count() == 11 and hp.locator('img.rc-files-img').is_visible(), hp.inner_text()[:300])
    chips = hp.locator('.rc-page-chip').all_inner_texts()
    check('02: cada página con su código impreso', chips[:3] == ['pág 34-1', 'pág 34-2', 'pág 34-3'], chips[:4])
    check('02 abre la primera página de frenos (0011)', '0011' in hp.inner_text(), hp.inner_text()[:900])
    hp.locator('.rc-page-chip', has_text='pág 34-5').click()
    page.wait_for_timeout(300)
    check('02: otra página sin enlaces (0015)', '0015' in hp.inner_text())
    n0 = page.evaluate('rcFiles.items.length')
    page.set_input_files('#rcFilesInput', [str(FX / 'esquemas.7z')])
    page.wait_for_function(f'rcFiles.items.length > {n0} && !rcFiles.busy', timeout=60000)
    names = page.evaluate("rcFiles.items.slice(%d).map(i=>i.path+'|'+i.text.slice(0,40))" % n0)
    check('7z descomprimido con libarchive (RAR/7z)', any('esquemas.7z/esquemas/stromlaufplan_golf3.txt' in n and 'Stromlaufplan' in n for n in names), names)

    # Archivo y PDF protegidos con contraseña: la web la pide (window.rcAskPasswordHook) y abre.
    page.evaluate("window.rcAskPasswordHook=async(name)=>/7z|rar|zip/i.test(name)?'golf123':'clave9'")
    n1 = page.evaluate('rcFiles.items.length')
    page.set_input_files('#rcFilesInput', [str(FX / 'protegido.7z'), str(FX / 'protegido.pdf')])
    page.wait_for_function(f'rcFiles.items.length > {n1} && !rcFiles.busy', timeout=60000)
    got = page.evaluate("rcFiles.items.slice(%d).map(i=>i.path+'|'+i.text.slice(0,50))" % n1)
    check('PDF con contraseña: abierto con la clave', any('protegido.pdf' in g and 'Kupplung' in g for g in got), got)
    page.wait_for_function(f"rcFiles.items.some(i=>/protegido\\.7z\\//.test(i.path))", timeout=60000)
    got2 = page.evaluate("rcFiles.items.map(i=>i.path+'|'+i.text.slice(0,40))")
    check('7z con contraseña: abierto con 7z-wasm', any('protegido.7z/taller/golf3.txt' in g and 'Zahnriemen' in g for g in got2), [g for g in got2 if 'protegido.7z' in g])
    n3 = page.evaluate('rcFiles.items.length')
    page.set_input_files('#rcFilesInput', [str(FX / 'protegido_mhe.7z')])
    page.wait_for_function(f"rcFiles.items.length > {n3} && !rcFiles.busy", timeout=60000)
    got3 = page.evaluate("rcFiles.items.map(i=>i.path+'|'+i.text.slice(0,40))")
    check('7z con cabecera cifrada: abierto con la clave', any('protegido_mhe.7z/taller/frenos.txt' in g and 'Bremsen' in g for g in got3), [g for g in got3 if 'mhe' in g])

    page.locator('#rcFiles').screenshot(path=str(ROOT / 'tests' / 'screenshots' / 'importador.png'))
    check('sin errores de JavaScript', not errors, '; '.join(errors))
    browser.close()

server.shutdown()
failed = [r for r in results if not r[1]]
print(f'\n{len(results) - len(failed)}/{len(results)} comprobaciones superadas')
sys.exit(1 if failed else 0)
