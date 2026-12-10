"""Prueba de navegador del selector de vehículos (Playwright + Chromium).

Requisitos: pip install playwright && playwright install chromium
            git clone https://github.com/gor3a/vehicle-makes-models.git <ruta>
Uso:        python3 tests/e2e_selector.py <ruta-al-clon-de-vehicle-makes-models>

Sirve la app desde este repositorio y responde a las descargas de raw.githubusercontent.com
con los ficheros del clon local (mismo commit que catalog/index.json). Toda otra petición
externa se bloquea, de modo que la prueba no depende de la red.
"""
import functools
import http.server
import json
import re
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parent.parent
DATA = Path(sys.argv[1]) / 'data' / 'json'
SHOTS = ROOT / 'tests' / 'screenshots'
SHOTS.mkdir(exist_ok=True)

handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
handler.log_message = lambda *a: None
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{server.server_port}/index.html'

state = {'fail_raw': False, 'raw_hits': 0}
results = []


def check(name, cond, info=''):
    results.append((name, bool(cond), info))
    print(('PASS ' if cond else 'FAIL ') + name + (f' — {info}' if info and not cond else ''))


def route(r):
    url = r.request.url
    if url.startswith('http://127.0.0.1'):
        return r.continue_()
    m = re.match(r'https://raw\.githubusercontent\.com/gor3a/vehicle-makes-models/[0-9a-f]{40}/data/json/([a-z0-9\-]+\.json)$', url)
    if m and not state['fail_raw']:
        state['raw_hits'] += 1
        return r.fulfill(status=200, body=(DATA / m.group(1)).read_bytes(), headers={'content-type': 'text/plain', 'access-control-allow-origin': '*'})
    if m:
        return r.fulfill(status=503, body='down')
    if url.startswith('https://de.wikipedia.org/w/api.php'):
        cors = {'access-control-allow-origin': '*', 'content-type': 'application/json'}
        if 'list=search' in url:
            hit = [{'title': 'VW Golf III'}] if 'Golf' in url else []
            return r.fulfill(status=200, body=json.dumps({'query': {'search': hit}}), headers=cors)
        if 'action=parse' in url:
            html = (ROOT / 'tests' / 'fixtures' / 'wikipedia-de-vw-golf-iii.html').read_text(encoding='utf8')
            return r.fulfill(status=200, body=json.dumps({'parse': {'title': 'VW Golf III', 'text': {'*': html}}}), headers=cors)
    return r.abort()


def open_year(page, field):
    if field == 'anio':
        page.evaluate("document.getElementById('yearOptional').open=true")


def choose(page, field, text, option_regex):
    open_year(page, field)
    inp = page.locator(f'#{field} input')
    inp.click()
    inp.fill(text)
    opt = page.locator(f'#{field} .choices button').filter(has_text=re.compile(option_regex)).first
    opt.wait_for(timeout=15000)
    opt.click()


def options(page, field):
    open_year(page, field)
    page.locator(f'#{field} input').click()
    page.wait_for_timeout(150)
    return page.locator(f'#{field} .choices button').all_inner_texts()


with sync_playwright() as p:
    browser = p.chromium.launch()
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    ctx.route('**/*', route)
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL)
    status = page.locator('#engineStatus')

    # 1. Índice y marcas
    page.wait_for_function("window.RCCatalog && document.querySelector('#marca input')")
    page.wait_for_timeout(500)
    page.locator('#marca input').click()
    page.locator('#marca input').fill('volks')
    page.wait_for_timeout(200)
    opts = page.locator('#marca .choices button').all_inner_texts()
    check('marca: búsqueda por primeras letras', any(o.startswith('Volkswagen') for o in opts), str(opts[:3]))
    page.locator('#marca input').fill('citroen')
    page.wait_for_timeout(150)
    check('marca: normaliza acentos (citroen → Citroën)', any('Citroën' in o for o in page.locator('#marca .choices button').all_inner_texts()))

    # 2. Cascada Volkswagen → Golf 1991 → año → motor
    choose(page, 'marca', 'volks', r'^Volkswagen')
    expect(status).to_contain_text('generaciones', timeout=20000)
    check('carga por marca desde commit fijado', state['raw_hits'] == 1, str(state['raw_hits']))
    choose(page, 'modelo', 'golf 1993', r'Golf 3 Doors \(1991\)')
    check('modelo y generación en un campo', page.locator('#modelo input').input_value() == 'Golf · Golf 3 Doors (1991)')
    eng_all = options(page, 'motor')
    check('sin año: todos los motores de la generación', len(eng_all) == 13, str(len(eng_all)))
    yrs = options(page, 'anio')
    check('años limitados a la generación', yrs[:1] == ['1997'] and yrs[-1] == '1991' and len(yrs) == 7, str(yrs))
    choose(page, 'anio', '1995', r'^1995$')
    check('con año: no se inventan exclusiones de motor', len(options(page, 'motor')) == 13)
    choose(page, 'motor', '1.9L TDI', r'90 CV / 66 kW')
    sheet = page.locator('#engineSpecs').inner_text()
    check('ficha: potencia CV/kW', '90 CV / 66 kW' in sheet, sheet[:200])
    check('ficha: código no consta', re.search(r'Código de motor\s+no consta en la fuente', sheet) is not None)
    check('ficha: fuente y versión', 'autoevolution.com vía vehicle-makes-models' in sheet and 'versión ad1d976' in sheet)
    check('ficha: par máximo (no de apriete)', 'Par máximo del motor' in sheet and 'apriete' not in sheet)
    expect(page.locator('#engineSpecs')).to_contain_text('según Wikipedia', timeout=15000)
    sheet = page.locator('#engineSpecs').inner_text()
    check('Wikipedia: código de motor según el año (1995 → 1Z)', re.search(r'Código de motor\s+1Z — según Wikipedia', sheet) is not None, sheet[:400])
    check('Wikipedia: válvulas, distribución, alimentación, turbo, diámetro × carrera y compresión',
          all(k in sheet for k in ('8 (2 por cilindro)', 'OHC, correa dentada', 'inyección directa', 'turbocompresor, intercooler', '79,5 mm × 95,5 mm', '19,5:1')), sheet)
    check('Wikipedia: enlace y licencia', 'CC BY-SA 4.0' in sheet and page.locator('#engineSpecs a', has_text='Wikipedia').count() == 1)
    check('Wikipedia: código usado por RC DeepSearch', page.evaluate("rcVehicleIdentity().engineCodes") == ['1Z'] and page.evaluate("rcVehicleIdentity().structured.engineCodeOrigin") == 'wikipedia')
    page.screenshot(path=str(SHOTS / 'movil-ficha.png'), full_page=False)
    page.locator('#engineSpecs').screenshot(path=str(SHOTS / 'ficha-motor.png'))

    # 3. Unidades imperiales
    page.select_option('#rcUnits', 'imperial')
    check('unidades imperiales en la ficha', 'lbf·ft' in page.locator('#engineSpecs').inner_text())
    page.select_option('#rcUnits', 'si')

    # 4. Identidad para RC DeepSearch
    ident = page.evaluate('rcVehicleIdentity()')
    s = ident['structured']
    check('identidad estructurada', s['brand'] == 'Volkswagen' and s['model'] == 'Golf' and s['year'] == 1995 and s['displacementCc'] == 1896 and s['powerKw'] == 66, json.dumps(s)[:300])
    check('sin códigos deducidos de TDI', 'TDI' not in ident['engineCodes'] and ident['structured']['engineCodeOrigin'] in (None, 'wikipedia'), str(ident['engineCodes']))
    check('consultas en varios idiomas', {q['lang'] for q in ident['queries']} >= {'en', 'es', 'de', 'fr'})
    page.locator('.rc-code input').fill('1z')
    ident = page.evaluate('rcVehicleIdentity()')
    check('código aportado por el usuario', ident['engineCodes'] == ['1Z'] and ident['structured']['engineCodeOrigin'] == 'usuario')
    check('estricto: código del usuario usado en rcEngineCodes', page.evaluate("rcEngineCodes(rcVehicleIdentity())") == ['1Z'])

    # 5. Cambiar modelo limpia año y motor; cambiar marca limpia todo
    choose(page, 'modelo', 'golf 2017', r'Golf 3 Doors \(2017\)')
    check('cambio de modelo limpia año y motor', page.locator('#anio input').input_value() == '' and page.locator('#motor input').input_value() == '' and page.locator('#engineSpecs').inner_text() == '')
    check('cambio de modelo limpia código del usuario', page.evaluate('rcCat.userCode') == '')

    # 6. Romanos / Mk
    page.locator('#modelo input').fill('golf iii')
    page.wait_for_timeout(200)
    note = page.locator('#modelo .choices .rc-note').first.inner_text()
    check('Mk/romanos: aviso sin inventar generación', 'no usa la denominación Mk3' in note, note)
    page.keyboard.press('Escape')

    # 7. Entrada manual
    page.locator('#motor input').click()
    page.locator('#motor input').fill('2.0 TDI CR motor de sustitución')
    page.locator('#motor .choices .rc-manual').click()
    sheet = page.locator('#engineSpecs').inner_text()
    check('motor manual marcado como dato del usuario', 'aportado por el usuario' in sheet, sheet[:300])
    check('motor manual en identidad', page.evaluate('rcVehicleIdentity().structured.userProvided.engine') is True)

    # 8. Teclado
    choose(page, 'marca', 'seat', r'^SEAT')
    expect(status).to_contain_text('generaciones', timeout=20000)
    check('cambio de marca limpia modelo', page.locator('#modelo input').input_value() == '')
    page.locator('#modelo input').click()
    page.locator('#modelo input').fill('ibiza')
    page.keyboard.press('ArrowDown')
    page.keyboard.press('Enter')
    check('selección con teclado', page.locator('#modelo input').input_value().startswith('Ibiza · '), page.locator('#modelo input').input_value())

    # 9. Error de red y reintento
    state['fail_raw'] = True
    choose(page, 'marca', 'skoda', r'^Skoda|^Škoda')
    expect(status).to_contain_text('No se pudo descargar', timeout=20000)
    check('error de carga: botón reintentar visible', page.locator('#engineCatalog').is_visible())
    page.locator('#modelo input').click()
    page.locator('#modelo input').fill('ibiza')
    page.wait_for_timeout(150)
    check('error de carga: no quedan modelos de la marca anterior', not any(t.startswith('Ibiza · ') for t in page.locator('#modelo .choices button').all_inner_texts()))
    page.locator('#modelo input').fill('Octavia II')
    page.locator('#modelo .choices .rc-manual').click()
    check('error de carga: entrada manual de modelo', page.evaluate('rcVehicleIdentity().structured.userProvided.model') is True)
    state['fail_raw'] = False
    page.locator('#engineCatalog').click()
    expect(status).to_contain_text('generaciones', timeout=20000)
    check('reintento tras error', not page.locator('#engineCatalog').is_visible())

    # 10. Caché IndexedDB: recarga sin red para los ficheros de marca
    hits = state['raw_hits']
    state['fail_raw'] = True
    page.reload()
    page.wait_for_timeout(600)
    choose(page, 'marca', 'volks', r'^Volkswagen')
    expect(status).to_contain_text('caché local', timeout=20000)
    check('caché IndexedDB sin red', state['raw_hits'] == hits)

    # 11. Garaje: restaurar un vehículo guardado
    choose(page, 'modelo', 'golf 1993', r'Golf 3 Doors \(1991\)')
    choose(page, 'motor', '1.9L TD', r'75 CV / 55 kW')
    page.evaluate('rememberVehicle()')
    page.reload()
    page.wait_for_timeout(600)
    page.locator('#garage summary').click()
    page.locator('#garageList article button').first.click()
    expect(page.locator('#engineSpecs')).to_contain_text('75 CV / 55 kW', timeout=20000)
    check('garaje restaura generación y motor', page.locator('#modelo input').input_value() == 'Golf · Golf 3 Doors (1991)')
    # Generación fuera de las primeras sugerencias (Volkswagen tiene 284): antes se trataba como dato del usuario.
    page.evaluate("localStorage.setItem('rcGarage.v1', JSON.stringify([{tipo:'Turismo',marca:'Volkswagen',modelo:'Golf GTI / GTD / GTE · Golf GTI / GTD / GTE (1992)',anio:'',motor:'2.0L · 1984 cm³ · 116 CV / 85 kW · gasolina',codigo:''}]))")
    page.reload()
    page.wait_for_timeout(600)
    page.locator('#garage summary').click()
    page.locator('#garageList article button').first.click()
    expect(page.locator('#engineSpecs')).to_contain_text('116 CV / 85 kW', timeout=20000)
    gsheet = page.locator('#engineSpecs').inner_text()
    check('garaje: generación más allá de las 80 primeras', page.evaluate('!!rcCat.gen') and 'aportado por el usuario' not in gsheet, gsheet[:300])

    # 12. Tipo sin catálogo abierto
    page.select_option('#tipo', 'Motocicleta')
    check('tipo motocicleta: marcas locales, sin catálogo de turismos', 'Yamaha' in ' '.join(options(page, 'marca')) and 'Volkswagen' not in ' '.join(options(page, 'marca')))

    # 13. Índice inaccesible
    ctx2 = browser.new_context()
    ctx2.route('**/*', route)
    ctx2.route('**/catalog/index.json', lambda r: r.fulfill(status=500, body='x'))  # la última ruta tiene prioridad
    pg2 = ctx2.new_page()
    pg2.goto(URL)
    expect(pg2.locator('#engineStatus')).to_contain_text('No se pudo cargar el catálogo abierto', timeout=10000)
    check('índice caído: aviso y alternativa manual', pg2.locator('#engineCatalog').is_visible())
    ctx2.close()

    page.set_viewport_size({'width': 1280, 'height': 900})
    page.screenshot(path=str(SHOTS / 'escritorio.png'))
    check('sin errores de JavaScript', not errors, '; '.join(errors))
    browser.close()

server.shutdown()
failed = [r for r in results if not r[1]]
print(f'\n{len(results) - len(failed)}/{len(results)} comprobaciones superadas')
sys.exit(1 if failed else 0)
