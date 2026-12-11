# Catálogo de vehículos y motorizaciones

Documentación técnica de la integración de `vehicle-makes-models` en AutoWorkshopRC.
Datos auditados sobre el commit `ad1d976` (15-11-2026) del repositorio original.

## 1. Fuente y licencia

| | |
|---|---|
| Repositorio | https://github.com/gor3a/vehicle-makes-models |
| Commit usado | `ad1d97654d7ac50b393bfeafad3b8b21f5f15657` (fijado en `catalog/index.json`) |
| Origen declarado | autoevolution.com; las marcas egipcias Speranza y El Nasr son de elaboración propia del autor |
| Licencia de los datos | **ODbL 1.0** (`LICENSE-DATA`); el código del repositorio es MIT |
| Obligaciones | Atribuir a "vehicle-makes-models" y a autoevolution.com con enlace; indicar cambios; **share-alike**: toda base derivada que se use públicamente debe ofrecerse también bajo ODbL |

Cómo se cumple en la app:

- Los datos de motorización **no se copian** al repositorio: la app descarga el fichero de cada marca desde el repositorio original, en el commit fijado.
- `catalog/index.json` (lista de marcas con recuentos) es una derivación. Se publica bajo ODbL 1.0 y lo indica en su campo `source.attribution`.
- La atribución con enlaces aparece bajo el selector y en cada ficha, junto con la versión (`ad1d976`).
- El repositorio original no documenta los prefijos `rdw/`, `eea/` y `fueleconomy/` (ver §3). Probablemente corresponden al registro neerlandés RDW, a la Agencia Europea de Medio Ambiente y a fueleconomy.gov, pero no está verificado. La ficha los muestra como "marca de procedencia" sin afirmar su origen.

Antes de redistribuir datos modificados, revisa el texto legal completo: https://opendatacommons.org/licenses/odbl/1-0/

## 2. Esquema real

`all.json` (82 MB, 216 grupos) es un array de `{group, makes:[…]}`. Cada fichero por marca (`data/json/<slug>.json`) tiene la misma forma con un solo grupo. No hay grupos con más de una marca ni nombres de marca duplicados.

Totales: **216 marcas · 3.640 modelos · 8.102 generaciones · 31.520 motores.**

| Nivel | Campo | Tipo | Nulos | Notas |
|---|---|---|---|---|
| Marca | `name` | string | 0 | |
| | `country` | string | 188 ausentes | Solo 28 marcas lo traen |
| Modelo | `name` | string | 0 | Algunos repiten la marca: "MERCEDES BENZ Vito", "CITROEN C5 Crosstourer" |
| | `yearStart` / `yearEnd` | int \| null | 408 / 1.961 | |
| Generación | `name` | string | 0 | Formato "Golf 3 Doors (1991)". **No hay Mk/I/II/III** salvo nombres literales de Austin |
| | `yearStart` / `yearEnd` | int \| null | 282 / 1.943 | `yearEnd` nulo = en producción o desconocido |
| | `bodyType` | string \| null | 7.691 | Valores mezclados, varios en neerlandés ("Niet geregistreerd", "stationwagen") |
| | `engines` | array | — | 383 generaciones sin motores |
| Motor | `label` | string | 0 | "1.9L TDI 5MT FWD (90 HP)" |
| | `fuelType` | string \| null | 693 | 21 valores ("Gasoline", "Petrol", "Mild Hybrid Diesel"…) |
| | `displacementCc` | int \| float \| null | 1.472 | 4 valores decimales (4999.7) |
| | `cylinders` | int \| null | 1.827 | La disposición (V6, L4) solo está en `specs` |
| | `powerHp` | int \| float \| null | 865 | **Unidad no homogénea** (ver §3) |
| | `torqueNm` | int \| null | 2.234 | Par máximo del motor |
| | `transmission`, `drivetrain` | string \| null | 1.469 / 1.160 | 679 variantes de texto de caja |
| | prestaciones, consumo, medidas, peso | number \| null | — | `zeroToHundredKmhS`, `topSpeedKmh`, `fuelEconomyCombinedL100`, `lengthMm`… |
| | `specs` | object | — | 79 claves distintas, "SECCIÓN / Campo" con unidades en el valor |

## 3. Limitaciones encontradas

**Códigos de motor y válvulas: cobertura 0 %.** Ningún motor de los 31.520 tiene código de motor ni número de válvulas, ni en campos ni en `specs`. La ficha muestra "no consta en la fuente". El usuario puede añadir el código a mano y queda marcado como aportado por él.

**`powerHp` mezcla unidades.** En los motores con kW originales en `specs`, la relación hp/kW es ≈1,341 (hp mecánico) en 22.238 casos y ≈1,360 (CV métrico) en 8.303. A veces la etiqueta contradice el campo: el Golf 1.6 de 1991 dice "(100 HP)" en `label`, pero `powerHp` y `specs` dan 101 HP para 74 kW (99,2 hp mecánicos o 100,6 CV). Por eso:

| Caso | Motores | Tratamiento |
|---|---|---|
| kW originales en `specs` | 30.323 | CV = kW × 1,35962, indicado como calculado. Se muestran también los hp/bhp originales |
| kW explícitos solo en la etiqueta ("125 kW Electric") | 273 | Igual, citando la etiqueta |
| `powerHp` sin kW | 66 | Se muestra la cifra sin convertir, con la advertencia de unidad no verificada |
| Sin potencia | 858 | "no consta en la fuente" |

**Generaciones.** El dataset no numera generaciones. "Golf III" o "Golf Mk3" no tienen equivalencia, y "3 Doors" no es una tercera generación. El buscador avisa cuando la denominación pedida no existe y deja elegir por años. **No se asigna numeración por orden cronológico**, porque las generaciones de facelift ("Golf 5 Doors" 2007, 2008 y 2010) la falsearían.

**Duplicados.** Hay 779 generaciones con nombre repetido dentro del mismo modelo (p. ej. tres "Golf GTI / GTD / GTE (2024)", una por versión) y 171 generaciones con etiquetas de motor repetidas. Todas se conservan con sufijo "variante n/N" y los campos que las distinguen.

**Otros.**
- El dataset no clasifica por tipo de vehículo: incluye cuadriciclos (Aixam), ATV (Polaris) y algunos comerciales ligeros (Caddy, Transporter Kombi, Transit Custom).
- Hay 985 motores con prefijos de procedencia no documentados: `rdw/` en 668, `eea/` en 298 y `fueleconomy/` en 19.
- Algunos nombres de Austin escriben "MK 11" y "MK 111", probablemente por "MK II" y "MK III". Se respetan tal cual.

## 4. Arquitectura

```
catalog/index.json        índice de marcas (38 KB), commit fijado, atribución   ← en el repo
rc-catalog.js             lógica pura (normalización, índices, unidades, ficha, identidad, consultas)
index.html                interfaz: selector en cascada, caché, ficha, VIN, garaje, RC DeepSearch
public/                   copia sincronizada de los tres ficheros anteriores (Worker)
```

Flujo de carga:

1. Al abrir la app se descarga `catalog/index.json` y se guarda en IndexedDB. Sin red, se usa la copia guardada.
2. Al elegir una marca se descarga solo su fichero (de 0,2 KB a 6,7 MB; Volkswagen pesa 4,7 MB). Primero desde `raw.githubusercontent.com/…/<commit>/…` y, si falla, desde el espejo jsDelivr del mismo commit. Se guarda en IndexedDB con la clave `<commit>/<fichero>`.
3. `RCCatalog.buildMakeIndex` construye las etiquetas y los tokens de búsqueda una vez por marca. Cada pulsación recorre solo las generaciones de esa marca (284 en Volkswagen).
4. **Versionado.** Si `index.json` trae otro commit, las claves de commits anteriores se borran de IndexedDB y las marcas se vuelven a descargar al usarlas.
5. **Errores.** Si falla la descarga de una marca aparece "Reintentar carga del catálogo" y se puede seguir escribiendo modelo y motor a mano. La interfaz no se bloquea en ningún momento, porque todo es asíncrono.

**Actualizar el dataset:**

```bash
git clone https://github.com/gor3a/vehicle-makes-models.git /tmp/vmm
node scripts/build-catalog-index.mjs /tmp/vmm   # regenera catalog/index.json con el nuevo commit
node scripts/sync-public.mjs                    # copia a public/
```

No hay servicios de pago ni dependencia obligatoria de Cloudflare. El catálogo funciona igual en GitHub Pages que en el Worker.

## 4 bis. Datos complementarios de motor: Wikipedia (V2.67)

El catálogo no trae códigos de motor ni válvulas. Al elegir un motor, la app busca el artículo de la generación en Wikipedia en alemán, que es la edición con tablas técnicas más completas, y lee esas tablas (`RCCatalog.parseWikiEngineTables`). Por cada motor obtiene: código ("Motorkennbuchstaben/Motorcode/Motorkennung"), periodo de fabricación, válvulas por cilindro, distribución, alimentación, sobrealimentación, diámetro × carrera y compresión.

- **Asociación estricta** (`matchWikiEngines`). Exige cilindrada ±15 cm³, potencia ±1,5 kW, combustible compatible y periodo que solape con la generación; si hay año elegido, el periodo debe incluirlo. Si varias columnas coinciden, desempata por la sigla del nombre (D frente a SDI). Sin cilindrada o potencia en el catálogo, no se asocia nada.
- **Artículo correcto.** Solo se acepta un artículo si su título nombra la marca o el modelo y si al menos una columna coincide con la generación. Así se descartan, por ejemplo, el Seat Cordoba para un Ibiza o el Clio II para un Clio III.
- **Ficha.** Cada dato lleva su procedencia ("· Wikipedia (de)"), el código va marcado "según Wikipedia; confirmar en el motor", y la ficha incluye el enlace a la tabla y la licencia (CC BY-SA 4.0). Los términos alemanes se traducen (Zahnriemen → correa dentada, Direkteinspritzung → inyección directa…).
- **RC DeepSearch.** Usa esos códigos cuando el usuario no ha escrito uno, con origen `wikipedia`.
- **Caché.** 30 días en IndexedDB, por marca y generación.
- **Cobertura comprobada** el 10-12-2026: VW Golf III (los 13 motores del catálogo), Audi A4 B6, Ford Focus, Opel Astra H, Renault Clio II, Toyota Corolla y BMW E46 M3. No la tienen, entre otros, Peugeot 206, Opel Astra G y BMW E36. Cuando no hay datos, la ficha lo dice.
- **Wikipedia no es una fuente oficial:** los códigos son orientativos hasta comprobarlos en el motor o en la documentación del fabricante.

## 5. Selector

| Campo | Comportamiento |
|---|---|
| Tipo | Turismo y Furgoneta usan el catálogo abierto. Motocicleta, Camión y Otro usan las listas locales y NHTSA vPIC (sin motorizaciones) |
| Marca | Sugerencias al pulsar, búsqueda por primeras letras, sin acentos y con alias (Mercedes → Mercedes-Benz, VW → Volkswagen). También incluye marcas locales y de vPIC, rotuladas "sin motorizaciones" |
| Modelo y generación | Un solo campo "Golf · Golf 3 Doors (1991)" con años y número de motores. Admite búsqueda por modelo, generación, año ("golf 1995") y Mk/romanos cuando el dataset los usa |
| Año (opcional) | Limitado a los años de la generación (todos si no constan). **No filtra motores**: la fuente no da años por motor. Avisa si queda fuera del intervalo |
| Motorización | Todas las variantes de la generación: "1.9L TDI · 1896 cm³ · 90 CV / 66 kW · diésel" |
| VIN | Desplegable opcional. Aplica marca y, si coincide una sola generación por modelo y año, la generación. El motor de vPIC se muestra pero **no rellena** la motorización |

Al cambiar marca o modelo se limpian los campos que dependen de ellos. Todos los campos aceptan entrada manual ("Usar «…» (dato aportado por el usuario)"), y esos datos quedan marcados en la identidad y en la ficha. Se puede navegar con el teclado (↑ ↓ Intro Esc).

## 6. RC DeepSearch

`rcVehicleIdentity()` devuelve, además de `text` y `engineTerms` (compatibles con el código existente):

- `structured`: marca, modelo, generación, año o intervalo, combustible, cilindrada, kW, CV, `engineCodes` y qué campos aportó el usuario.
- `queries`: consultas alternativas en inglés, español, alemán, francés e italiano. Cada una usa un subconjunto distinto: vehículo + años, cilindrada + combustible, código de motor (solo si consta) y potencia en kW. La variante web excluye reseñas y anuncios.

`rcEngineCodes` usa ahora solo códigos explícitos. Antes deducía "códigos" de cualquier sigla en mayúsculas del texto del motor; eso hacía pasar TFSI o JTD por códigos de motor. `RCCatalog.documentMatch` distingue entre coincidencia de vehículo y código de motor coincidente, y nunca declara compatibilidad sin código.

## 7. Buscador de manuales

Probado contra los servicios reales desde la web publicada el 10-12-2026 con seis vehículos: Golf III, Clio III, BMW Serie 3 E46, Ibiza 6L, Corolla E12 y Focus CC/206 CC (sin resultados en archive.org).

| Problema observado | Corrección |
|---|---|
| Pasaban el Golf I (1974–1984), una página del Vento, subastas y carritos de tienda: el filtro se aplicaba sobre las 24.000 primeras letras de la página, menús incluidos | `RCCatalog.classifyDocument` decide con **título y URL**: exige el modelo, descarta anuncios y subastas, compara los años o intervalos con los de la generación (sin tolerancia en intervalos; ±1 en años sueltos) y marca las tiendas y muros de pago |
| El Haynes del Clio 2001–2005 aparecía para el Clio 2006–2009 | Los intervalos ya no tienen tolerancia. Un solo año en común se etiqueta "parcial" (p. ej. BMW E90 2005–2010 para un E46 2002–2005) |
| El mismo manual aparecía dos veces (espejos manualzz/manualzilla) | Deduplicación por título normalizado entre todas las fuentes |
| Resumen "2 manuales PDF" con 15 tarjetas | Resumen con el total real: PDF de archive.org, web de acceso libre y de pago |
| Extractos con texto de menús y avisos de compra | Extracto limpio con las líneas que nombran el modelo; el texto completo queda en un desplegable |
| loc.gov bloqueado siempre por CORS; Google Books en 429 | loc.gov retirado; Google Books se desactiva en la sesión tras un 429 o 403 |
| Tras unas 15 búsquedas, Tavily (modo gratuito sin clave) responde 429, también a través del Worker, y la app lo mostraba como "Red/CORS" | Se detecta, se pausa la búsqueda web 5 minutos sin reintentar y el resumen lo dice. Archive.org y el resto de fuentes siguen funcionando |

**Solo manuales de tu modelo, legibles en la web (V2.63).** Se muestran únicamente los documentos del modelo seleccionado cuyo título o URL indica años de la generación, que además puedan leerse dentro de la app (`RCCatalog.isOwnModelDocument`). No se muestran tiendas, muros de pago, documentos genéricos del modelo ni los que solo coinciden en un año de transición; el diagnóstico indica cuántos se han descartado y por qué. Sin generación seleccionada (modelo escrito a mano) basta con el modelo.

- **PDF de archive.org:** se muestran con el visor oficial incrustado (`archive.org/embed/<id>`), con paginación, sin salir de la web.
- **PDF de otras webs:** se descargan (hasta 30 MB, solo si la web lo permite por CORS) y se dibujan con pdf.js 3.11.174 desde cdnjs, de 4 en 4 páginas. Funciona también en móvil, donde un PDF dentro de un iframe no se muestra.
- **Páginas web:** el texto completo, limpio de menús y enlaces, aparece dentro de la tarjeta.
- El primer resultado se abre solo; los demás visores se cargan al abrir su tarjeta. El enlace de descarga y la fuente quedan como dato secundario.
- `rcStrictMatch` acepta abreviaturas de marca ("VW" por Volkswagen).

Orden de las tarjetas: PDF de la generación → web libre de la generación. Las búsquedas en archive.org bajan de 18 a 12 consultas.

**Carpetas MEGA anidadas y relevancia en 02 (V2.79–V2.80).**
- **Carpetas de MEGA con subcarpetas:** se recorren recursivamente y cada archivo lleva su subcarpeta en el nombre (p. ej. «Motor - correa.pdf»). Descarga en paralelo.
- **02 más preciso:** la búsqueda dentro del manual de archive.org (texto por palabras) exige ahora todas las palabras significativas del término o la frase exacta (`rcRelevance`), así «filtro de aceite» ya no casa páginas que solo dicen «filtro». Las páginas se ordenan por relevancia y se deduplican.

**Más hosters y descargas en paralelo (V2.78).**
- **Gofile** añadido al Worker (cuenta de invitado + enlace directo). Hosters: Google Drive/Docs, Scribd, Yumpu, Issuu, MEGA (archivos y carpetas), MediaFire, Dropbox, Pixeldrain, Gofile y PDF/ZIP/RAR/7z sueltos.
- **1fichier** no se automatiza: su descarga gratuita exige espera y CAPTCHA, y no se usa cuenta de pago; se ofrece abrirlo en tu navegador.
- **Descargas en paralelo** (hasta 4 a la vez) en lugar de una tras otra, con la caché de IndexedDB evitando repetir las ya bajadas.

**Más hosters y archivos cifrados (V2.75).**
- **ZIP, RAR y 7z con contraseña:** se abren en el navegador con 7z-wasm (7-Zip en WebAssembly). La web pide la contraseña y reintenta.
- **Worker `/api/file`:** nuevo hoster Pixeldrain; si un enlace devuelve una página en vez del archivo, rastrea su botón de descarga y lo sigue (un salto, revalidando que sea público); y usa r.jina.ai como respaldo para leer páginas que bloquean el acceso directo.
- **No se integra** ningún servicio de descarga que use cuentas de pago o que sirva para saltarse logins; para archivos realmente tras inicio de sesión se sigue ofreciendo abrirlos en tu navegador.

**Más acceso a documentos (V2.74).** Carpetas de MEGA (descifradas en el navegador), enlaces caídos recuperados de Wayback Machine, PDF con contraseña, y sin límite de número de descargas. Las descargas que piden iniciar sesión no se burlan: se ofrece abrirlas en tu navegador. Detalles en [ARCHIVOS.md](ARCHIVOS.md).

**Descarga de documentos que no se pueden incrustar (V2.73).** Los enlaces de blogs y foros a Mega, MediaFire, Dropbox, Google Drive o archivos PDF/ZIP/RAR/7z se descargan, se importan en RC Files y se muestran en 01. 02 busca dentro de ellos. Se descargan como máximo 3 por búsqueda, de hasta 150 MB cada uno. Detalles en [ARCHIVOS.md](ARCHIVOS.md).

**Tamaño del manual y fuentes no oficiales (V2.72).**
- **Páginas y tamaño.** `RCCatalog.manualKind` decide si un documento es técnico, de servicio o dudoso:
  - Haynes, Chilton, Clymer, So wird's gemacht…: de servicio siempre.
  - Título «Service Manual» o «Service and Repair»: de servicio salvo que tenga ≥ 500 págs (o ≥ 80 MB si no constan páginas), tamaño propio de un manual de fábrica como Bentley.
  - Reparaturleitfaden, Werkstatthandbuch, factory, Revue Technique, esquemas eléctricos…: técnico aunque sea corto.
  - El resto con < 150 págs (o < 20 MB): «posible manual de servicio». Se muestra, pero detrás de los técnicos, y lo indica la tarjeta.
  - Se aplica en archive.org (páginas y MB del metadato) y en los PDF de la web (páginas con pdf.js).
- **Blogs, foros y documentos de usuarios.**
  - Dos búsquedas web más: una limitada a blogs y sitios de documentos (Blogspot, WordPress, Scribd, Yumpu, Issuu, DocPlayer, PDFCoffee, Studylib, Calaméo, Google Drive, foros) y otra con «pdf blog forum descargar».
  - De cada página del modelo se siguen hasta 16 enlaces, incluidos los externos a Google Drive, Google Docs, Scribd, Yumpu, Issuu y PDF.
  - Cada documento se muestra **dentro de la web** con el visor del propio servicio (por ejemplo `drive.google.com/file/d/ID/preview`). Un PDF externo que no se puede descargar por CORS se ve con el visor de Google.
  - Pasan los mismos filtros: modelo, años, manual de taller, no de servicio. Llevan la etiqueta «No oficial · servicio · enlazado en blog» y van detrás de los oficiales.
  - En 02, si el manual de 01 es uno de estos visores, no se puede buscar dentro desde la app: se muestra el documento con el término a buscar en su lupa.
  - Mega, MediaFire o Dropbox no se pueden mostrar incrustados y no se usan.

**Solo manuales técnicos (V2.71).**
- Se descartan los manuales de servicio para aficionados: Haynes, Chilton, Clymer, «Service (and Repair) Manual», «Service Manual», «manual de servicio», «So wird's gemacht» y «Jetzt helfe ich mir selbst» (`RCCatalog.isServiceManual`). Se comprueba el título, la ruta, la descripción, la editorial y, en archive.org, **el texto de la portada** (primeros 6 KB de `_djvu.txt`), porque hay escaneos con título neutro que son un Haynes.
- Se buscan y se aceptan los técnicos: workshop manual, factory/technical manual, Reparaturleitfaden, Werkstatthandbuch, Selbststudienprogramm, manual de taller, manuel de réparation, Revue Technique.
- Consecuencia: si para un modelo solo había manuales de servicio, 01 ya no muestra ninguno. Es el caso del Golf III en archive.org (el único libre era un Haynes del Golf II). Tus propios archivos subidos en «RC Files» no se filtran.

**Manual visible directamente y 02 enlazado con 01 (V2.70).**
- **Visor del manual en 01** (`#rcManualView`, bajo «Buscar manual de taller»). Al aparecer resultados se muestra solo el mejor manual que se puede ver aquí, en este orden: tus archivos, manuales completos libres, parciales, extractos y, si no hay otro, el manual en préstamo (con su explicación). Pulsar cualquier otra tarjeta lo cambia en el visor; las tarjetas ya no se despliegan.
- **Búsqueda de 01 mejorada.** La primera consulta a archive.org pide manuales completos libres (excluye las colecciones de préstamo). El motor ya no es obligatorio para buscar.
- **02 enlazado con 01** (`#rcRepairHelp`). Al elegir una reparación en el índice de 02 (o su operación):
  1. Muestra el vehículo y los datos de motor de 01 que importan para esa reparación (código, distribución, válvulas… con su procedencia).
  2. Si 01 aún no tiene manual, lanza la búsqueda.
  3. Busca la reparación dentro del manual de 01 en español, inglés, alemán y francés (`rc-repair.js`, 330 reparaciones). En archive.org usa su texto indexado (`fulltext/inside.php`); en tus archivos y en PDF, el texto extraído.
  4. Muestra **directamente la página** donde aparece y deja cambiar de página con botones, sin enlaces.
- Si cambia la generación en 01, el manual y la ayuda de 02 se recalculan.

**Manuales de reparación completos, interfaz limpia (V2.64).**
- **Solo reparación.** Se descartan manuales de usuario o del propietario, de instalación de accesorios, de radio y navegación, catálogos, despieces, folletos y fichas técnicas. Desde V2.71 tampoco cuentan los manuales de servicio (Haynes, Chilton…).
- **Completitud.** `RCCatalog.manualCompleteness` usa las páginas (metadato `imagecount` de archive.org o `numPages` de pdf.js) o, si no constan, el tamaño del PDF. Completo: ≥150 págs o ≥20 MB; parcial: 40–149 págs o 5–20 MB; por debajo, extracto. Cada tarjeta lo indica ("PDF · 640 págs · manual completo · archive.org").
- **Orden.** Primero los completos de acceso libre, de más a menos páginas; después los parciales y, al final, los completos en préstamo.
- **Préstamo.** Los manuales completos con derechos de autor que archive.org solo presta (1 hora, cuenta gratuita) aparecen con el botón "Pedir prestado y leer en archive.org". Incrustados solo mostrarían la portada, y la app no se salta ese préstamo.
- **Extractos.** Los extractos, las páginas web sueltas y las guías de iFixit o Wikibooks van al desplegable "Extractos y procedimientos sueltos".
- **Búsqueda.** La primera consulta a archive.org busca manuales completos con todos los nombres de la marca ("VW" o "Volkswagen") y colecciones de referencia: Haynes, Bentley, Chilton, Reparaturleitfaden, So wird's gemacht, Revue Technique y "manual de taller". `rcStrictMatch` y `rcPotentialDocument` entienden "VW" y el formato de años de Haynes "(92-96)".
- **Interfaz.** Una línea de estado con el resumen, la lista de manuales y "Detalles de la búsqueda" plegado al final: mensajes técnicos, límites de servicio y "Importar manual".
- **Fuentes retiradas.** OpenLibrary, Google Books, Stack Exchange, GitHub, Crossref y Zenodo solo daban referencias, nunca un manual legible.

**Limitación conocida.** Sin denominaciones de generación ni códigos de chasis en el dataset, un título sin años como "Bentley BMW 3 Series (E36)" no se puede descartar para un E46. El filtro estricto que ya existía (`rcStrictMatch`) exige años coincidentes o código de motor, así que la mayoría de estos documentos no llega a mostrarse.

## 8. Cambios respecto a la versión anterior

- **Eliminada** la lista fija de 13 motores del "Golf III" con códigos (1Z, AHU, AAZ, ABF…) y sus años de 1996. No tenían fuente y se mostraban como opciones del catálogo. Siguen en el historial de git si se quieren recuperar como datos documentados.
- **Eliminada** la numeración de generaciones por orden cronológico (`generationAliases`).
- El `all.json` completo (82 MB) ya no se descarga al abrir la app: ahora se descarga una marca cada vez, con caché.
- vPIC ya no añade sus marcas estadounidenses a la lista de turismos, salvo que falle el índice del catálogo.

## 9. Pruebas

```bash
npm install && npm test                      # 60 pruebas unitarias (jsdom para el lector de Wikipedia) con fixtures y resultados reales
node tests/search-regression.mjs             # regresión existente de RC DeepSearch
python3 tests/e2e_selector.py /tmp/vmm       # selector: 38 comprobaciones en Chromium (requiere playwright)
python3 tests/e2e_manual_search.py /tmp/vmm <pdfjs-dist>  # buscador y 02: 46 comprobaciones (pdfjs-dist 3.11.174 opcional, para probar el visor)
```

Los fixtures de `tests/fixtures/` son extractos sin modificar del commit `ad1d976` (ODbL 1.0).
