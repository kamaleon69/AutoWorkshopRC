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
| RAR, 7z, tar, .doc, .xls, HEIC… | **No admitidos**: se avisa y se pide descomprimirlos o convertirlos (p. ej. a ZIP o PDF) |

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
