/*
 * RC Files — lógica del importador de archivos del vehículo (sin DOM ni red).
 *
 * El usuario sube ZIP, PDF, Word, texto o fotos; la interfaz extrae el texto (pdf.js,
 * mammoth, Tesseract) y este módulo decide: categoría, orden, nombres limpios, duplicados,
 * datos del vehículo detectados y búsqueda de texto completo. Todo ocurre en el navegador.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RCFiles = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

  // ------------------------------------------------------------------ tipos de archivo

  const KINDS = [
    ['zip', /\.(zip)$/i, /zip/],
    ['archive', /\.(rar|7z|tar|tgz|tar\.gz|tar\.bz2|tar\.xz)$/i, /x-rar|vnd\.rar|x-7z|x-tar/],
    ['pdf', /\.pdf$/i, /pdf/],
    ['docx', /\.docx$/i, /officedocument\.wordprocessingml/],
    ['text', /\.(txt|md|csv|log|html?|xml|json)$/i, /^text\//],
    ['image', /\.(jpe?g|png|webp|gif|bmp|tiff?)$/i, /^image\/(jpeg|png|webp|gif|bmp|tiff)/],
  ];
  const UNSUPPORTED = /\.(gz|bz2|xz|doc|xls|xlsx|ppt|pptx|heic|heif|dwg)$/i;

  function fileKind(name, type = '') {
    for (const [k, re, mime] of KINDS) if (re.test(name) || (type && mime.test(type))) return k;
    return UNSUPPORTED.test(name) ? 'unsupported' : 'other';
  }

  /** Rutas de sistema y basura de ZIP que no se importan. */
  function isJunkPath(path) {
    return /(^|\/)(__MACOSX|\.DS_Store|Thumbs\.db|desktop\.ini|\._[^/]*)($|\/)/i.test(path) || /\/$/.test(path);
  }

  // ------------------------------------------------------------------ clasificación

  /** Categorías y palabras clave (es, en, de, fr, it). La primera con más coincidencias gana. */
  const CATEGORIES = [
    ['Documentación del vehículo', /permiso de circulaci|ficha t[eé]cnica|tarjeta itv|\bitv\b|inspecci[oó]n t[eé]cnica|fahrzeugschein|zulassungsbescheinigung|carte grise|libretto di circolazione|registration certificate|v5c|\bvin\b|n[uú]mero de bastidor|fahrgestellnummer|factura|invoice|rechnung|presupuesto|seguro|insurance|garant[ií]a|warranty/g],
    ['Mantenimiento y pares de apriete', /mantenimiento|maintenance|wartung|entretien|manutenzione|inspecci[oó]n|service interval|intervalo|par de apriete|tightening torque|anzugsdrehmoment|couple de serrage|coppia di serraggio|capacidades|capacities|f[uü]llmengen|aceite|oil|[oö]l\b|filtro|filter/g],
    ['Motor', /\bmotor\b|engine|culata|cylinder head|zylinderkopf|culasse|cigüeñal|crankshaft|kurbelwelle|pist[oó]n|piston|kolben|v[aá]lvula|valve|ventil|inyecci[oó]n|injection|einspritz|injecteur|turbo|lubricaci[oó]n|lubrication|refrigeraci[oó]n|cooling|k[uü]hlung|termostato|thermostat|bomba de agua|water pump|wasserpumpe|escape|exhaust|abgas|egr|dpf|fap/g],
    ['Distribución', /distribuci[oó]n|timing belt|timing chain|zahnriemen|steuerkette|courroie de distribution|cinghia di distribuzione|tensor|tensioner|spanner|calado|timing marks|steuerzeiten/g],
    ['Transmisión y embrague', /embrague|clutch|kupplung|embrayage|frizione|caja de cambios|gearbox|getriebe|bo[iî]te de vitesses|cambio|transmisi[oó]n|transmission|diferencial|differential|palier|driveshaft|antriebswelle|homocin[eé]tica/g],
    ['Frenos', /freno|brake|bremse|frein|abs\b|esp\b|pinza|caliper|bremssattel|disco de freno|brake disc|bremsscheibe|pastilla|brake pad|bremsbel/g],
    ['Suspensión y dirección', /suspensi[oó]n|suspension|fahrwerk|federung|amortiguador|shock absorber|sto[ßs]d[aä]mpfer|direcci[oó]n|steering|lenkung|direction|r[oó]tula|ball joint|trapecio|control arm|querlenker|alineaci[oó]n|alignment|geometr/g],
    ['Electricidad y esquemas', /esquema el[eé]ctrico|wiring diagram|schaltplan|stromlaufplan|sch[eé]ma [eé]lectrique|schema elettrico|el[eé]ctric|electric|elektr|fusible|fuse|sicherung|rel[eé]|relay|centralita|ecu|steuerger[aä]t|sensor|alternador|alternator|lichtmaschine|motor de arranque|starter|anlasser|bater[ií]a|battery|batterie|conector|connector|stecker|can bus|obd/g],
    ['Diagnóstico y códigos de avería', /diagn[oó]stico|diagnosis|diagnose|c[oó]digo de aver[ií]a|fault code|fehlercode|dtc\b|\bp[0-3]\d{3}\b|vag-?com|vcds|testigo|warning lamp|kontrollleuchte/g],
    ['Climatización', /climatizaci[oó]n|aire acondicionado|air condition|klimaanlage|climatisation|calefacci[oó]n|heater|heizung|compresor de a\/?c|refrigerante r134|r1234yf/g],
    ['Carrocería e interior', /carrocer[ií]a|body|karosserie|carrosserie|parachoques|bumper|sto[ßs]f[aä]nger|puerta|door|t[uü]r\b|cerradura|lock|elevalunas|window regulator|fensterheber|interior|asiento|seat|sitz|airbag|retrovisor|mirror|spiegel|faro|headlight|scheinwerfer/g],
  ];

  /**
   * Categoría de un archivo según su nombre y su texto (el nombre pesa el triple).
   * Sin texto ni pistas en el nombre: «Fotos sin texto» o «Otros».
   */
  function classify(name, text = '', kind = '') {
    const n = String(name).toLowerCase(), t = String(text).slice(0, 60000).toLowerCase();
    let best = null, bestScore = 0;
    for (const [cat, re] of CATEGORIES) {
      const score = (n.match(re) || []).length * 3 + Math.min((t.match(re) || []).length, 40);
      if (score > bestScore) { best = cat; bestScore = score; }
    }
    if (best && bestScore >= 2) return best;
    if (kind === 'image' && norm(text).length < 20) return 'Fotos sin texto';
    return best || 'Otros';
  }

  /** ¿Es documentación técnica de reparación? (para mostrarlo en «Buscar manual de taller»). */
  function isRepairDoc(name, text = '') {
    const s = (name + ' ' + String(text).slice(0, 20000)).toLowerCase();
    return /manual de taller|workshop manual|service manual|repair manual|reparaturleitfaden|werkstatthandbuch|reparaturanleitung|manuel (de r[eé]paration|d.atelier)|revue technique|manuale (di )?officina|manual de reparaci[oó]n|haynes|bentley|autodata|desmontaje|removal and installation|ausbau und einbau|par de apriete|tightening torque|anzugsdrehmoment|esquema el[eé]ctrico|wiring diagram|schaltplan/.test(s);
  }

  // ------------------------------------------------------------------ datos detectados

  /** VIN de 17 caracteres (sin I, O ni Q) con forma plausible. */
  function detectVins(text) {
    const out = new Set();
    for (const m of String(text).toUpperCase().matchAll(/\b([A-HJ-NPR-Z0-9]{17})\b/g)) {
      const v = m[1];
      // Un VIN real mezcla letras y bastantes cifras; los 5 últimos caracteres suelen ser numéricos.
      if ((v.match(/[A-Z]/g) || []).length < 2 || (v.match(/\d/g) || []).length < 5 || !/\d{4}$/.test(v)) continue;
      out.add(v);
    }
    return [...out];
  }

  /** Códigos de motor conocidos (del catálogo o Wikipedia) que aparecen como palabra entera. */
  function detectKnownCodes(text, codes = []) {
    const t = ' ' + String(text).toUpperCase().replace(/[^A-Z0-9-]+/g, ' ') + ' ';
    return [...new Set(codes.filter(c => c && c.length >= 2 && t.includes(' ' + String(c).toUpperCase() + ' ')))];
  }

  /** Marcas mencionadas (de una lista), ordenadas por número de menciones. */
  function detectBrands(text, brands = []) {
    const t = ' ' + norm(text) + ' ';
    return brands.map(b => [b, (t.match(new RegExp(' ' + norm(b).replace(/ /g, ' ') + ' ', 'g')) || []).length])
      .filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).map(([b]) => b);
  }

  /** Número de página impreso en una hoja escaneada (cabecera o pie): «Página 12», «Seite 12», «12-3», «- 12 -». */
  function detectPageNumber(text) {
    const lines = String(text).split(/\n+/).map(l => l.trim()).filter(Boolean);
    const edge = [...lines.slice(0, 3), ...lines.slice(-3)].join('\n');
    const m = edge.match(/\b(?:p[aá]g(?:ina)?|page|seite|p\.)\s*(\d{1,4})\b/i)
      || edge.match(/^\s*[-–]\s*(\d{1,4})\s*[-–]\s*$/m)
      || edge.match(/^\s*(\d{1,4})\s*$/m);
    return m ? Number(m[1]) : null;
  }

  // ------------------------------------------------------------------ orden y nombres

  /** Nombre de archivo seguro y legible: sin carpetas, sin caracteres raros, con extensión. */
  function safeName(name) {
    const base = String(name).split(/[\\/]/).pop() || 'archivo';
    const m = base.match(/^(.*?)(\.[a-z0-9]{1,5})?$/i);
    const stem = (m[1] || 'archivo').normalize('NFC').replace(/[_]+/g, ' ').replace(/[^\p{L}\p{N} .\-()]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 90) || 'archivo';
    return stem + (m[2] || '').toLowerCase();
  }

  /** Comparación natural ("pag2" < "pag10"). */
  const natural = (a, b) => String(a).localeCompare(String(b), 'es', {numeric: true, sensitivity: 'base'});

  /**
   * Plan de orden: elimina duplicados (mismo hash), agrupa por categoría, ordena las
   * páginas escaneadas por número detectado y después por nombre natural, y asigna
   * rutas «Categoría/NN - nombre.ext» sin colisiones.
   * items: [{id, name, path, kind, category, hash, page, size}]
   */
  function organize(items) {
    const seen = new Map(), dupes = [], unique = [];
    for (const it of items) {
      if (it.hash && seen.has(it.hash)) { dupes.push({...it, duplicateOf: seen.get(it.hash).id}); continue; }
      if (it.hash) seen.set(it.hash, it);
      unique.push(it);
    }
    // Páginas escaneadas numeradas: se conserva el orden del escaneo y se agrupan por sección.
    const seq = numberedSequence(unique);
    const plan = [], inSeq = new Set();
    let sequence = null;
    if (seq) {
      const labels = seq.ordered.map(i => i.label || null);
      const sec = labels.some(Boolean) ? sequenceSections(labels) : null;
      // Sección sin título legible: se nombra por su contenido (Motor, Frenos…).
      if (sec) {
        const texts = new Map();
        seq.ordered.forEach((it, k) => { const s = sec.section[k]; if (s != null) texts.set(s, (texts.get(s) || '') + ' ' + (it.text || '')); });
        for (const [s, t] of texts) if (!sec.titles[s]) { const c = classify('', t); if (!/Otros|Fotos/.test(c)) sec.titles[s] = c; }
      }
      const pad = n => String(n).padStart(seq.width, '0');
      seq.ordered.forEach((it, k) => {
        inSeq.add(it.id);
        const s = sec?.section[k];
        const partDir = sec && sec.parts > 1 ? `Parte ${sec.part[k]}/` : '';
        const secDir = s != null ? `${String(s).padStart(2, '0')} ${sec.titles[s] || 'Sección'}/` : '';
        const lab = sec?.accepted.has(k) && it.label ? ` - pág ${String(it.label.section).padStart(2, '0')}-${it.label.page}` : '';
        const ext = (String(it.name).match(/\.[a-z0-9]+$/i)?.[0] || '.jpg').toLowerCase().replace('.jpeg', '.jpg');
        plan.push({id: it.id, category: 'Páginas escaneadas', section: s ?? null, part: sec?.part[k] ?? 1,
          path: `Páginas escaneadas/${partDir}${secDir}${pad(nameNumber(it.name))}${lab}${ext}`, page: nameNumber(it.name)});
      });
      sequence = {count: seq.ordered.length, missing: seq.missing, parts: sec?.parts || 1, sections: sec ? [...new Set(sec.section.filter(x => x != null))] : []};
    }
    const groups = new Map();
    for (const it of unique.filter(i => !inSeq.has(i.id))) {
      const c = it.category || 'Otros';
      if (!groups.has(c)) groups.set(c, []);
      groups.get(c).push(it);
    }
    const order = [...CATEGORIES.map(c => c[0]), 'Fotos sin texto', 'Otros'];
    const cats = [...groups.keys()].sort((a, b) => order.indexOf(a) - order.indexOf(b));
    for (const c of cats) {
      const list = groups.get(c).sort((a, b) =>
        (a.page ?? Infinity) - (b.page ?? Infinity) || natural(a.path || a.name, b.path || b.name));
      const used = new Set();
      list.forEach((it, i) => {
        let file = `${String(i + 1).padStart(2, '0')} - ${safeName(it.name)}`;
        while (used.has(file.toLowerCase())) file = file.replace(/(\.[a-z0-9]+)?$/i, ' (2)$1');
        used.add(file.toLowerCase());
        plan.push({id: it.id, category: c, path: `${c}/${file}`, page: it.page ?? null});
      });
    }
    // «Desordenado» si el orden original difiere del plan o había duplicados o carpetas mezcladas.
    const originalOrder = items.filter(it => !dupes.some(d => d.id === it.id)).map(it => it.id);
    const planOrder = plan.map(p => p.id);
    const allCats = sequence ? ['Páginas escaneadas', ...cats] : cats;
    const messy = dupes.length > 0 || originalOrder.join() !== planOrder.join() || !!sequence?.missing.length
      || new Set(items.map(it => (it.path || '').split('/').slice(0, -1).join('/'))).size > allCats.length
      || new Set(items.map(it => (String(it.name).match(/\.[a-z0-9]+$/i) || [''])[0])).size > new Set(items.map(it => (String(it.name).match(/\.[a-z0-9]+$/i) || [''])[0].toLowerCase())).size;
    return {plan, duplicates: dupes, categories: allCats, messy, sequence};
  }

  /** Índice legible del ZIP ordenado. */
  function indexText(plan, items, vehicle = '', sequence = null) {
    const byId = new Map(items.map(i => [i.id, i]));
    const lines = ['AutoWorkshopRC · Archivos del vehículo ordenados', vehicle ? `Vehículo: ${vehicle}` : '', `Generado: ${new Date().toISOString().slice(0, 10)}`, ''];
    if (sequence?.missing?.length) {
      const m = sequence.missing;
      lines.push(`ATENCIÓN: ${m.length === 1 ? 'falta 1 página' : `faltan ${m.length} páginas`} en la numeración de las fotos: ${m.length > 12 ? m.slice(0, 12).join(', ') + '…' : m.join(', ')}.`, '');
    }
    let cat = null;
    for (const p of plan) {
      const dir = p.path.split('/').slice(0, -1).join(' / ');
      if (dir !== cat) { cat = dir; lines.push('', `## ${cat}`); }
      const it = byId.get(p.id);
      lines.push(`- ${p.path.split('/').pop()}${p.page ? ` (página ${p.page})` : ''}  ← ${it?.path || it?.name || ''}`);
    }
    return lines.filter((l, i) => l || lines[i - 1]).join('\n') + '\n';
  }

  // ---------------------------------------------------- secuencias de páginas escaneadas

  /** Número del nombre de archivo ("0296.jpg" → 296, "IMG_0012 (2).JPG" → 12). */
  function nameNumber(name) {
    const stem = String(name).split('/').pop().replace(/\.[a-z0-9]+$/i, '').replace(/\s*\(\d+\)$/, '');
    const m = stem.match(/(\d{1,5})(?!.*\d)/);
    return m ? Number(m[1]) : null;
  }

  /**
   * ¿Las fotos forman una secuencia numerada (escaneo de un libro)? Si ≥ 8 imágenes y ≥ 70 %
   * llevan número en el nombre, se ordenan por ese número (el orden del escaneo) y se calculan
   * los números que faltan. Devuelve null si no hay secuencia.
   */
  function numberedSequence(items) {
    const imgs = items.filter(i => i.kind === 'image');
    const numbered = imgs.filter(i => nameNumber(i.name) != null);
    if (numbered.length < 8 || numbered.length < imgs.length * 0.7) return null;
    const ordered = [...numbered].sort((a, b) => nameNumber(a.name) - nameNumber(b.name) || natural(a.path || a.name, b.path || b.name));
    const nums = [...new Set(ordered.map(i => nameNumber(i.name)))];
    const missing = [];
    for (let k = 1; k < nums.length; k++) for (let n = nums[k - 1] + 1; n < nums[k] && missing.length < 500; n++) missing.push(n);
    return {ordered, missing, width: Math.max(4, String(nums[nums.length - 1]).length)};
  }

  /** Código de página impreso en la cabecera ("13-35", "13 – 35"): {section, page} o null. */
  function detectPageLabel(text) {
    const top = String(text).split(/\n+/).slice(0, 4).join(' ');
    const m = top.match(/(?<![\d.])(\d{2})\s*[-–—]\s*(\d{1,3})(?![\d.,])/);
    if (m) return {section: Number(m[1]), page: Number(m[2])};
    const first = String(text).split(/\n+/)[0] || '';
    const t = first.match(/^\s*(\d{2})\s+([A-ZÁÉÍÓÚÑ][^\d]{3,80})/);
    if (!t) return null;
    // Título corto: hasta 5 palabras, sin el texto de la columna vecina.
    const title = t[2].split(/\s+/).slice(0, 5).join(' ').replace(/[\s,.;:(—–-]+$/, '').trim();
    return {section: Number(t[1]), page: 0, title};
  }

  /**
   * Sección de cada página de una secuencia a partir de los códigos leídos por OCR.
   * Se aceptan solo los códigos que forman la subsecuencia no decreciente más larga
   * (descarta lecturas erróneas, p. ej. un «21» dentro del «27»); el resto hereda la sección
   * anterior. Si la sección baja mucho (65 → 16), empieza una nueva parte del libro.
   * labels: array paralelo a la secuencia con {section, page, title} o null.
   */
  function sequenceSections(labels) {
    const parts = [];
    let start = 0;
    const known = labels.map((l, i) => l ? [i, l.section] : null).filter(Boolean);
    for (let k = 1; k < known.length; k++) {
      // Nueva parte: caída fuerte y confirmada por la siguiente lectura.
      // Nueva parte: caída fuerte, confirmada por la lectura siguiente y con la anterior respaldada por la suya.
      const [i, s] = known[k], prev = known[k - 1][1], prev2 = known[k - 2]?.[1], next = known[k + 1]?.[1];
      if (prev - s >= 30 && next != null && Math.abs(next - s) <= 10 && prev2 != null && Math.abs(prev - prev2) <= 10) { parts.push([start, i - 1]); start = i; }
    }
    parts.push([start, labels.length - 1]);
    const section = new Array(labels.length).fill(null), part = new Array(labels.length).fill(0), accepted = new Set();
    parts.forEach(([lo, hi], p) => {
      const seq = [];
      for (let i = lo; i <= hi; i++) if (labels[i]) seq.push([i, labels[i].section]);
      const tails = [], prev = new Array(seq.length).fill(-1);
      for (let k = 0; k < seq.length; k++) {
        let a = 0, b = tails.length;
        while (a < b) { const m = (a + b) >> 1; if (seq[tails[m]][1] <= seq[k][1]) a = m + 1; else b = m; }
        if (a > 0) prev[k] = tails[a - 1];
        tails[a] = k;
      }
      for (let k = tails.length ? tails[tails.length - 1] : -1; k >= 0; k = prev[k]) accepted.add(seq[k][0]);
      let cur = null;
      const first = seq.find(([i]) => accepted.has(i))?.[1] ?? null;
      for (let i = lo; i <= hi; i++) {
        if (accepted.has(i)) cur = labels[i].section;
        section[i] = cur ?? first;
        part[i] = p + 1;
      }
    });
    const titles = {};
    labels.forEach((l, i) => { if (l?.title && accepted.has(i) && !titles[l.section]) titles[l.section] = l.title; });
    return {section, part, parts: parts.length, accepted, titles};
  }

  // ------------------------------------------------------------------ búsqueda

  /**
   * Busca en el texto extraído. Todas las palabras deben aparecer en la misma página o
   * fragmento; devuelve las coincidencias ordenadas con un extracto.
   * docs: [{id, name, category, pages: [texto por página]}]
   */
  function searchDocs(docs, query, {limit = 30} = {}) {
    const terms = norm(query).split(' ').filter(t => t.length >= 2);
    if (!terms.length) return [];
    const hits = [];
    for (const d of docs) {
      (d.pages || []).forEach((txt, i) => {
        const n = ' ' + norm(txt) + ' ';
        if (!terms.every(t => n.includes(t))) return;
        const score = terms.reduce((s, t) => s + (n.split(t).length - 1), 0) + (terms.every(t => norm(d.name).includes(t)) ? 5 : 0);
        hits.push({id: d.id, name: d.name, category: d.category, page: i + 1, score, snippet: snippet(txt, terms)});
      });
    }
    // Empate: se respeta el orden de los documentos (el del manual).
    return hits.map((h, k) => [h, k]).sort((a, b) => b[0].score - a[0].score || a[1] - b[1]).map(x => x[0]).slice(0, limit);
  }

  function snippet(text, terms, width = 220) {
    const flat = String(text).replace(/\s+/g, ' ').trim();
    const low = flat.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    let at = -1;
    for (const t of terms) { at = low.indexOf(t); if (at >= 0) break; }
    const start = Math.max(0, at - width / 3);
    return (start > 0 ? '…' : '') + flat.slice(start, start + width).trim() + (start + width < flat.length ? '…' : '');
  }

  return {norm, fileKind, isJunkPath, classify, isRepairDoc, detectVins, detectKnownCodes, detectBrands,
    detectPageNumber, safeName, organize, indexText, searchDocs, nameNumber, numberedSequence, detectPageLabel, sequenceSections, CATEGORIES: CATEGORIES.map(c => c[0])};
});
