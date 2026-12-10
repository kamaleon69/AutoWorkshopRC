# AutoWorkshopRC

Documentación técnica para talleres de automoción: identificación del vehículo y búsqueda de manuales y procedimientos (RC DeepSearch).

## Catálogo de vehículos y motores

El selector usa [vehicle-makes-models](https://github.com/gor3a/vehicle-makes-models) (ODbL 1.0, compilado de autoevolution.com): 216 marcas, 8.102 generaciones y 31.520 motores. Al elegir una marca se descarga solo su fichero, desde un commit fijado, y se guarda en IndexedDB.

El dataset **no incluye códigos de motor ni válvulas**, y su campo de potencia mezcla hp y CV. Por eso la app calcula los CV a partir de los kW originales. Esquema, limitaciones, licencia y pruebas en [docs/CATALOGO.md](docs/CATALOGO.md).

## Desarrollo

```bash
node scripts/sync-public.mjs            # copia index.html, rc-catalog.js y catalog/ a public/ (Worker)
node --test tests/*.test.mjs            # pruebas unitarias
node tests/search-regression.mjs        # regresión de RC DeepSearch
python3 tests/e2e_selector.py <clon>    # prueba en navegador (Playwright)
```

`index.html` en la raíz lo sirve GitHub Pages; `public/` lo sirve el Worker. Ambos deben estar sincronizados.

Datos del catálogo © colaboradores de vehicle-makes-models, ODbL 1.0. `catalog/index.json` es una base derivada, publicada también bajo ODbL 1.0.
