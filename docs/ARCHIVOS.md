# RC Files · importador de archivos del vehículo (V2.68)

Desplegable «RC Files · Archivos del vehículo», debajo del garaje. Todo se procesa **en el navegador**: los archivos no se envían a ningún servidor y desaparecen al cerrar o recargar la página.

## Qué admite

| Tipo | Cómo se lee |
|---|---|
| ZIP (también ZIP dentro de ZIP) | JSZip 3.10.1; se ignoran `__MACOSX`, `.DS_Store`, `Thumbs.db` y carpetas vacías |
| PDF | Texto con pdf.js 3.11.174, hasta 600 páginas. Si casi no tiene texto se trata como escaneado y se ofrece OCR |
| Word `.docx` | mammoth 1.8.0 (solo texto) |
| Texto, HTML, CSV, JSON | Lectura directa |
| Fotos (JPG, PNG, WebP, GIF, BMP, TIFF) | OCR opcional con Tesseract.js 5.1.1 (español, inglés y alemán) |
| RAR (v4 y v5), 7z, tar | Se descomprimen en el navegador. Primero con libarchive.js 2.0.2 (rápido); si el archivo está cifrado o libarchive no puede, con **7z-wasm** (7-Zip 24.09 en WebAssembly, `vendor/7z/`), que sí abre ZIP, RAR y 7z protegidos con contraseña |
| PDF con contraseña | Se pide la contraseña y se abre con ella (pdf.js) |
| .doc, .xls, HEIC… | **No admitidos**: se avisa y se pide convertirlos (p. ej. a PDF) |

## Qué hace

- **Ordenar** (`RCFiles.organize`):
  - Si las fotos forman una secuencia numerada (≥ 8 fotos y ≥ 70 % con número en el nombre), se conserva el **orden del escaneo** y se avisa de los números que faltan.
  - Con OCR, se agrupan por la sección del código de página impreso ("13-35"). Los errores de lectura se corrigen con la subsecuencia no decreciente más larga, y un salto fuerte confirmado (p. ej. del grupo 65 al 16) indica una parte nueva del libro.
  - El resto de archivos se clasifica por sistema según el nombre y el texto (Motor, Distribución, Frenos, Electricidad y esquemas, Documentación del vehículo…).
  - Se eliminan los duplicados exactos (SHA-256), se limpian los nombres y se unifican las extensiones.
- **Buscar:** texto completo por página, sin acentos ni mayúsculas. Al pulsar un resultado se abre el visor dentro de la web (imagen o página de PDF).
- **Datos del vehículo:** detecta VIN (botón «Usar VIN»), marca y códigos de motor conocidos.
- **Descargar:**
  - **ZIP ordenado** con carpetas e `00 - Índice.txt` (incluye las páginas que faltan).
  - **PDF combinado** en el mismo orden: fotos como páginas y PDF copiados tal cual. Las fotos leídas con OCR llevan una capa de texto invisible, así que el PDF se puede buscar. Los Word y textos van solo en el ZIP.
- **Integración:**
  - «Buscar manual de taller» muestra primero «Tus archivos»; las páginas escaneadas cuentan como un solo manual.
  - La búsqueda de reparaciones añade «En tus archivos» con las páginas que mencionan el componente.

## Límites conocidos

- **OCR lento:** en el navegador tarda de 1 a 3 s por foto (un manual de 1300 páginas: 30–60 min). Es opcional, muestra lo que falta y se puede detener. Ordenar, agrupar y descargar funcionan sin OCR (con OCR se añaden las secciones y la búsqueda en fotos). El idioma se descarga la primera vez (unos 20 MB).
- **Memoria:** el PDF combinado se crea en memoria; con cientos de MB conviene un ordenador, no el móvil.
- **Sin marcadores:** el PDF de la web no tiene marcadores; las secciones están en el índice del ZIP.
- **Nombres de sección aproximados:** si una portada no tiene título legible, la sección se nombra por su contenido (Motor, Frenos…).

## Caso real probado

`Manual_e30.zip`: manual de taller oficial BMW Serie 3 E30 en español, 1295 fotos (118 MB) desordenadas dentro del ZIP, con .JPG y .jpg mezclados. Con el texto OCR de las 1295 páginas, `organize` reconstruye las 3 partes del libro (pares de apriete, datos técnicos e instrucciones de reparación), sus secciones por grupo BMW y los 12 números que faltan (0297–0308).

## Pruebas

- `node --test tests/files.test.mjs`
- `python3 tests/e2e_importador.py <clon vehicle-makes-models> <node_modules con jszip, mammoth, pdf-lib y pdfjs-dist@3.11.174>` (24 comprobaciones; el OCR se sustituye por un doble de prueba)


## Documentos descargados de blogs y foros (V2.73)

El buscador de 01 también descarga los documentos enlazados en blogs y foros que no se pueden ver incrustados y los mete aquí:
- **Mega:** se descargan y se descifran en el navegador (AES-CTR con la clave del enlace, que nunca sale del navegador).
- **MediaFire, Dropbox, Google Drive y PDF/ZIP/RAR de blogs sin CORS:** pasan por `/api/file` del Worker opcional de Cloudflare. Ese Worker solo atiende a la propia web, solo a esos servicios o extensiones, nunca devuelve páginas HTML y admite como máximo 150 MB.
- Si el Worker no está disponible, el documento se omite y se explica en «Detalles de la búsqueda».
- Los archivos descargados aparecen en la lista de RC Files con su origen. En 01 salen como «No oficial · descargado de …», no como «Tus archivos». 02 busca dentro de ellos igual que en los tuyos.
- Como máximo se descargan 3 documentos por búsqueda. Si 01 muestra un Google Drive incrustado, 02 lo descarga al buscar una reparación para poder mirar dentro.

## Enlaces difíciles (V2.74)

- **Carpetas de MEGA** (`mega.nz/folder/…#clave`): se listan y se descarga cada archivo. El cifrado de MEGA se resuelve en el navegador con `vendor/rc-crypto.js` (AES-128 ECB/CBC, comprobado contra Node; la clave sale del propio enlace y no se envía a ningún sitio).
- **Enlaces caídos:** si un documento no responde, se busca una copia en Wayback Machine (archive.org) y se descarga desde ahí.
- **Descargas que piden iniciar sesión:** no se intenta burlar el acceso. Se avisa y se ofrece el enlace para que lo abras tú, donde ya tienes la sesión iniciada.
- **PDF con contraseña:** la web la pide y abre el PDF con ella.
- **Archivos comprimidos con contraseña (ZIP, RAR, 7z):** la web pide la contraseña y los abre con 7z-wasm.
- Sin límite práctico de número de descargas (hasta 24 por búsqueda, 4 en paralelo) ni de datos; cada archivo hasta 500 MB. Lo ya descargado se cachea en IndexedDB y no se vuelve a bajar.