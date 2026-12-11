# AutoWorkshopRC

Documentación técnica para talleres de automoción: identificación del vehículo y búsqueda de manuales y procedimientos (RC DeepSearch).

## Buscador de manuales (01) y ayuda de reparación (02)

- **01 muestra el manual directamente.** Al buscar, el mejor manual que se puede ver aparece ya abierto en un visor, sin pulsar enlaces (orden: tus archivos → completos libres → parciales → extractos → préstamo). Pulsar otra tarjeta lo cambia en el visor.
- **Solo manuales técnicos de taller.** Se descartan los de servicio para aficionados (Haynes, Chilton, Clymer, «Service Manual»…), salvo los de fábrica muy extensos (Bentley). Se valora también el nº de páginas y el tamaño.
- **02 usa los datos de 01.** Al elegir una reparación, muestra el vehículo y los datos de motor relevantes, busca el término dentro del manual en español, inglés, alemán y francés, y abre directamente la página.
- **Fuentes.** archive.org y, cuando el servicio gratuito de búsqueda web no está en pausa por su límite de uso, blogs y foros.
- **Documentos no oficiales.** Los enlazados en blogs/foros se muestran o se descargan: Google Drive, Docs, Scribd, Yumpu, Issuu, MEGA (archivos y carpetas, descifrados en el navegador), MediaFire, Dropbox, Pixeldrain y PDF/ZIP/RAR/7z. Enlaces caídos se recuperan de Wayback Machine. Los descargados se cachean en IndexedDB para no repetir la descarga. **No** se integran servicios de pago ni se burla ningún inicio de sesión. Detalles en [docs/CATALOGO.md](docs/CATALOGO.md).

## Catálogo de vehículos y motores

El selector usa [vehicle-makes-models](https://github.com/gor3a/vehicle-makes-models) (ODbL 1.0, compilado de autoevolution.com): 216 marcas, 8.102 generaciones y 31.520 motores. Al elegir una marca se descarga solo su fichero, desde un commit fijado, y se guarda en IndexedDB.

El dataset **no incluye códigos de motor ni válvulas**, y su campo de potencia mezcla hp y CV. Por eso la app calcula los CV a partir de los kW originales. Esquema, limitaciones, licencia y pruebas en [docs/CATALOGO.md](docs/CATALOGO.md).

## Archivos del vehículo

«RC Files» importa ZIP, RAR, 7z, tar, PDF, Word, texto y fotos del coche en el propio navegador (no se suben a ningún servidor). Descomprime con libarchive.js y, para archivos cifrados o con contraseña (ZIP, RAR, 7z), con 7z-wasm pidiendo la clave; los PDF con contraseña se abren con pdf.js. Los ordena, detecta páginas que faltan y duplicados, permite buscar en su texto (con OCR opcional en las fotos) y los descarga ordenados en ZIP o en un PDF combinado. Detalles en [docs/ARCHIVOS.md](docs/ARCHIVOS.md).

## Desarrollo

```bash
node scripts/sync-public.mjs            # copia index.html, módulos, vendor/ y catalog/ a public/ (Worker)
node scripts/sync-public.mjs --check    # verifica que raíz y public/ están sincronizados
node --test tests/*.test.mjs            # pruebas unitarias (incluye worker.js y rc-crypto)
node tests/search-regression.mjs        # regresión de RC DeepSearch
python3 tests/e2e_selector.py <clon>              # selector en navegador (Playwright)
python3 tests/e2e_manual_search.py <clon> <pdfjs> # buscador 01 y ayuda 02
python3 tests/e2e_importador.py <clon> <node_modules>   # importador de archivos
```

`index.html` en la raíz lo sirve GitHub Pages; `public/` lo sirve el Worker de Cloudflare (opcional), que además expone `/api/file`: descarga del lado del servidor de documentos públicos que el navegador no puede bajar por CORS (MediaFire, Dropbox, Drive, Pixeldrain, Wayback), con rastreo del botón de descarga. Ambas copias deben estar sincronizadas. Librerías de terceros en `vendor/` (libarchive.js, 7z-wasm, rc-crypto).

Datos del catálogo © colaboradores de vehicle-makes-models, ODbL 1.0. `catalog/index.json` es una base derivada, publicada también bajo ODbL 1.0.
