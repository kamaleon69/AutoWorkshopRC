/*
 * RC Catalog — lógica del catálogo de vehículos y motorizaciones de AutoWorkshopRC.
 *
 * Sin dependencias ni acceso al DOM: se usa en el navegador (window.RCCatalog)
 * y en las pruebas de Node (module.exports).
 *
 * Datos: vehicle-makes-models (gor3a) · ODbL 1.0 · compilados de autoevolution.com.
 * Esquema real auditado en docs/CATALOGO.md. Puntos clave que condicionan este código:
 *   - Ningún motor tiene código de motor ni número de válvulas en el dataset.
 *   - `powerHp` mezcla hp mecánicos y CV métricos según el registro. Por eso la
 *     potencia en CV se calcula SOLO a partir de los kW originales cuando constan.
 *   - Las generaciones se llaman "Golf 3 Doors (1991)"; no hay denominaciones Mk/I/II.
 *   - Hay generaciones con el mismo nombre dentro de un modelo y motores con la misma
 *     etiqueta dentro de una generación: se conservan todas, con un sufijo de variante.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RCCatalog = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const KW_TO_CV = 1.35962; // 1 kW = 1,35962 CV (caballo de vapor métrico, PS)
  const HP_TO_KW = 0.7457;  // 1 hp mecánico = 0,7457 kW
  const NM_TO_LBFT = 0.737562;
  const CC_TO_IN3 = 1 / 16.387064;

  // ---------------------------------------------------------------- normalización

  const ROMAN = {I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12};

  /** Minúsculas, sin acentos ni signos; espacios simples. */
  function norm(s) {
    return String(s ?? '')
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  /**
   * Tokens de búsqueda con equivalencias de generación:
   * "Golf III", "Golf Mk3", "Golf Mark 3", "Golf Gen 3" → ["golf", "3"].
   * Los romanos se convierten solo cuando son de dos letras o más, o van tras
   * Mk/Mark/Gen, para no transformar una "V" o una "I" sueltas de un nombre comercial.
   * No se deduce ninguna numeración que no aparezca en el texto.
   */
  function searchTokens(s) {
    const raw = String(s ?? '')
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/\b(mk|mark|gen|generation|generacion)\s*(?=[ivxIVX0-9])/gi, ' § ')
      .replace(/([a-z])(\d)/gi, '$1 $2');
    const parts = raw.toUpperCase().split(/[^A-Z0-9§]+/).filter(Boolean);
    const out = [];
    for (let i = 0; i < parts.length; i++) {
      const t = parts[i];
      if (t === '§') continue;
      const afterMk = parts[i - 1] === '§';
      // Los números de generación se marcan con "g" ("g3") para no confundirlos con
      // otros números del nombre ("Golf 3 Doors" no es la tercera generación).
      if (ROMAN[t] && (t.length >= 2 || afterMk)) out.push('g' + ROMAN[t]);
      else if (afterMk && /^\d{1,2}$/.test(t)) out.push('g' + Number(t));
      else out.push(t.toLowerCase());
    }
    return out;
  }

  const BRAND_ALIASES = {
    'mercedes': 'mercedes benz', 'mercedes benz': 'mercedes benz', 'vw': 'volkswagen',
    'citroen': 'citroen', 'skoda': 'skoda', 'alfa': 'alfa romeo', 'chevy': 'chevrolet',
    'land rover': 'land rover', 'range rover': 'land rover',
  };
  function brandKey(s) {
    const n = norm(s);
    return BRAND_ALIASES[n] || n;
  }

  // ------------------------------------------------------------------- unidades

  const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const round = (v, d = 0) => (v == null ? null : Math.round(v * 10 ** d) / 10 ** d);
  const fmt = (v, d = 0) => (v == null ? null : round(v, d).toLocaleString('es-ES', {maximumFractionDigits: d}));

  /** Analiza una cadena de potencia de la fuente. Devuelve kW, hp y bhp tal como aparecen. */
  function parsePowerString(str) {
    if (!str) return null;
    const s = String(str);
    const grab = re => { const m = s.match(re); return m ? Number(m[1]) : null; };
    const kw = grab(/([\d.]+)\s*kw\b/i);
    const hp = grab(/([\d.]+)\s*hp\b/i);
    const bhp = grab(/([\d.]+)\s*bhp\b/i);
    const rpm = (s.match(/@\s*([\d][\d\s\-–]*\d|\d+)\s*RPM/i) || [])[1]?.replace(/\s+/g, '') || null;
    if (kw == null && hp == null) return null;
    return {kw, hp, bhp, rpm, raw: s};
  }

  /**
   * Potencia de un motor. Busca en `specs` la cifra cuyos hp coinciden con `powerHp`
   * para saber a qué potencia se refiere (motor térmico o total del sistema).
   *  - Con kW originales: CV = kW × 1,35962 (calculado, se indica).
   *  - kW explícitos en la etiqueta (p. ej. "125 kW Electric"): se usan esos kW.
   *  - Sin kW: la unidad de `powerHp` no es comprobable y no se convierte.
   */
  function powerInfo(e) {
    const specs = e?.specs || {};
    const candidates = [
      ['ENGINE SPECS / Power', 'motor térmico'],
      ['ENGINE SPECS / Total maximum power', 'total del sistema'],
      ['ENGINE SPECS / Electrical motor power', 'motor eléctrico'],
    ].map(([key, scope]) => ({key, scope, p: parsePowerString(specs[key])})).filter(x => x.p);
    const hpField = num(e?.powerHp);
    let pick = candidates.find(c => hpField != null && c.p.hp != null && Math.abs(c.p.hp - hpField) < 0.6)
      || candidates.find(c => c.key === 'ENGINE SPECS / Total maximum power')
      || candidates[0] || null;

    if (pick && pick.p.kw != null) {
      return {
        kw: pick.p.kw, cv: pick.p.kw * KW_TO_CV, cvCalculated: true,
        hpSource: pick.p.hp, bhpSource: pick.p.bhp, rpm: pick.p.rpm,
        scope: candidates.length > 1 || pick.scope !== 'motor térmico' ? pick.scope : null,
        unitKnown: true, origin: `specs["${pick.key}"]`, raw: pick.p.raw,
      };
    }
    const labelKw = e?.userProvided ? null : String(e?.label || '').match(/(\d+(?:[.,]\d+)?)\s*kW\b/i);
    if (labelKw) {
      const kw = Number(labelKw[1].replace(',', '.'));
      return {kw, cv: kw * KW_TO_CV, cvCalculated: true, hpSource: hpField, unitKnown: true,
        origin: 'label (kW explícitos)', raw: e.label, scope: null};
    }
    if (hpField != null && !e?.userProvided) {
      return {kw: null, cv: null, hpSource: hpField, unitKnown: false, origin: 'powerHp', raw: null, scope: null,
        note: 'Unidad no indicada en la fuente (puede ser hp mecánico o CV); no se convierte.'};
    }
    return null;
  }

  /** Par máximo del motor (no confundir con pares de apriete). */
  function torqueInfo(e) {
    const specs = e?.specs || {};
    const raw = specs['ENGINE SPECS / Torque'] || specs['ENGINE SPECS / Total maximum torque'] || null;
    const nmField = num(e?.torqueNm);
    let nm = nmField, rpm = null, lbft = null;
    if (raw) {
      const m = String(raw).match(/([\d.]+)\s*Nm/i);
      if (nm == null && m) nm = Number(m[1]);
      const l = String(raw).match(/([\d.]+)\s*lb-?ft/i);
      if (l) lbft = Number(l[1]);
      rpm = (String(raw).match(/Nm\s*@\s*([\d][\d\s\-–]*\d|\d+)\s*RPM/i) || [])[1]?.replace(/\s+/g, '') || null;
    }
    if (nm == null && lbft == null) return null;
    return {nm, lbft, rpm, raw, scope: !specs['ENGINE SPECS / Torque'] && raw ? 'total del sistema' : null};
  }

  const FUEL_ES = {
    'gasoline': 'Gasolina', 'petrol': 'Gasolina', 'regular gasoline': 'Gasolina', 'premium gasoline': 'Gasolina',
    'diesel': 'Diésel', 'electric': 'Eléctrico', 'mild hybrid': 'Híbrido ligero (MHEV)',
    'mild hybrid diesel': 'Híbrido ligero diésel (MHEV)', 'hybrid gasoline': 'Híbrido gasolina',
    'hybrid': 'Híbrido', 'hybrid diesel': 'Híbrido diésel', 'plug in hybrid': 'Híbrido enchufable (PHEV)',
    'natural gas': 'Gas natural (GNC)', 'ng biomethane': 'Gas natural / biometano', 'ethanol': 'Etanol',
    'lpg': 'GLP', 'liquefied petroleum gas lpg': 'GLP', 'gnl': 'GNL', 'hydrogen fuel cell': 'Pila de combustible de hidrógeno',
  };
  function fuelEs(f) {
    if (f == null || norm(f) === 'unknown') return null;
    return FUEL_ES[norm(f)] || String(f);
  }

  const DRIVE_ES = {'Front Wheel Drive': 'delantera', 'Rear Wheel Drive': 'trasera', 'All Wheel Drive': 'total (AWD)'};
  /** "6-speed manual" → "manual de 6 velocidades"; lo no reconocido se deja como en la fuente. */
  function transmissionEs(t) {
    const s = String(t);
    const m = s.match(/^(?:(manual|automatic),?\s*(\d+)[\s-]*speed|(\d+)[\s-]*(?:speed\s*)?(manual|automatic)(?:\s*speed)?)\b(.*)$/i);
    if (m) {
      const kind = (m[1] || m[4]).toLowerCase() === 'manual' ? 'manual' : 'automática';
      const n = m[2] || m[3];
      const rest = m[5].trim();
      return `${kind} de ${n} velocidad${n === '1' ? '' : 'es'}${rest ? ' ' + rest : ''}`;
    }
    if (/^cvt$/i.test(s)) return 'variador continuo (CVT)';
    return s;
  }

  /** "cylinders": 6 + spec "V6" → "6 (V6)". */
  function cylindersText(e) {
    const n = num(e?.cylinders);
    const layout = e?.specs?.['ENGINE SPECS / Cylinders'];
    if (n == null && !layout) return null;
    if (layout && n != null && String(layout).trim() !== String(n)) return `${n} (${layout})`;
    return String(n ?? layout);
  }

  function displacementCc(e) {
    const v = num(e?.displacementCc);
    return v == null ? null : Math.round(v);
  }

  /** Código de motor solo si el registro lo trae de forma explícita (hoy, ningún registro). */
  function engineCode(e) {
    if (e?.engineCode) return {value: String(e.engineCode), origin: e.userProvided ? 'usuario' : 'fuente'};
    for (const [k, v] of Object.entries(e?.specs || {})) {
      if (/engine\s*(code|model)\b/i.test(k) && v) return {value: String(v), origin: `specs["${k}"]`};
    }
    return null;
  }
  function valves(e) {
    if (e?.valves) return String(e.valves);
    for (const [k, v] of Object.entries(e?.specs || {})) if (/valves?\b/i.test(k) && v) return String(v);
    return null;
  }

  /** Procedencia del registro según los prefijos de `specs` (rdw/, eea/, fueleconomy/). */
  function provenance(e) {
    const s = e?.specs || {};
    const extra = ['rdw', 'eea', 'fueleconomy'].filter(p => s[`${p}/source`]);
    const hasAutoevolution = Object.keys(s).some(k => k.includes(' / '));
    return {autoevolution: hasAutoevolution, extra};
  }

  /** Nombre corto del motor: "2.0L TDI 6MT FWD (170 HP)" → "2.0L TDI". */
  function shortEngineName(label) {
    return String(label || '')
      .replace(/\(\s*[\d.,]+\s*(HP|PS|CV|KW)\s*\)/gi, ' ')
      .split(/\s+/)
      .filter(t => t && !/^\d*(AT|MT|AMT|DCT|DSG|CVT|SAT|AUTO|MAN)$/i.test(t) && !/^(FWD|RWD|AWD|4WD|4X4|2WD|4MATIC|QUATTRO|XDRIVE|4MOTION)$/i.test(t))
      .join(' ').trim();
  }

  // --------------------------------------------------------------- índice por marca

  /**
   * Construye el índice de una marca a partir del documento por marca del dataset
   * ({group, makes:[{name, models:[{name, generations:[…]}]}]}).
   * Valida tipos sin descartar registros incompletos.
   */
  function buildMakeIndex(doc, makeName) {
    if (!doc || !Array.isArray(doc.makes)) throw new Error('Formato de marca inesperado: falta "makes"');
    const make = doc.makes.find(m => brandKey(m.name) === brandKey(makeName)) || (doc.makes.length === 1 ? doc.makes[0] : null);
    if (!make) throw new Error(`La marca "${makeName}" no está en el fichero`);
    const generations = [];
    const issues = [];
    (make.models || []).forEach((model, mi) => {
      if (typeof model?.name !== 'string') { issues.push(`modelo ${mi} sin nombre`); return; }
      (model.generations || []).forEach((g, gi) => {
        if (typeof g?.name !== 'string') { issues.push(`${model.name}: generación ${gi} sin nombre`); return; }
        const ys = Number.isInteger(g.yearStart) ? g.yearStart : null;
        const ye = Number.isInteger(g.yearEnd) ? g.yearEnd : null;
        generations.push({
          id: `${mi}.${gi}`, model: model.name, name: g.name, yearStart: ys, yearEnd: ye,
          bodyType: g.bodyType ?? null, engines: Array.isArray(g.engines) ? g.engines : [], raw: g,
        });
      });
    });

    // Etiquetas únicas. Generaciones homónimas dentro del mismo modelo se numeran
    // y se distinguen por sus potencias, sin fusionarlas.
    const byName = new Map();
    for (const g of generations) {
      const k = g.model + '\u0000' + g.name;
      if (!byName.has(k)) byName.set(k, []);
      byName.get(k).push(g);
    }
    for (const list of byName.values()) {
      list.forEach((g, i) => {
        // "Modelo · Generación": RC DeepSearch separa ambos campos por " · ".
        const base = `${g.model} · ${g.name}`;
        const years = yearsText(g);
        g.label = list.length > 1 ? `${base} · variante ${i + 1}/${list.length}` : base;
        g.detail = [years, g.engines.length ? `${g.engines.length} motor${g.engines.length > 1 ? 'es' : ''}` : 'sin motores en la fuente',
          list.length > 1 ? powersSummary(g) : null].filter(Boolean).join(' · ');
        g.tokens = searchTokens(`${g.model} ${g.name}`);
      });
    }
    generations.sort((a, b) => a.model.localeCompare(b.model, 'es') || (b.yearStart ?? 0) - (a.yearStart ?? 0) || a.label.localeCompare(b.label, 'es'));
    const byId = new Map(generations.map(g => [g.id, g]));
    const byLabel = new Map(generations.map(g => [g.label, g]));
    return {make: make.name, country: make.country ?? null, generations, byId, byLabel, issues};
  }

  function yearsText(g) {
    if (g.yearStart == null && g.yearEnd == null) return 'años no constan';
    if (g.yearStart == null) return `hasta ${g.yearEnd}`;
    return `${g.yearStart}–${g.yearEnd ?? 'actualidad'}`;
  }
  function powersSummary(g) {
    const p = [...new Set(g.engines.map(e => { const i = powerInfo(e); return i?.cv != null ? Math.round(i.cv) + ' CV' : i?.hpSource != null ? i.hpSource + ' hp?' : null; }).filter(Boolean))];
    return p.length ? p.slice(0, 4).join(', ') + (p.length > 4 ? '…' : '') : null;
  }

  /** ¿Cubre la generación el año? null = no se puede saber (años ausentes). */
  function generationCoversYear(g, year, currentYear = new Date().getFullYear()) {
    if (!year) return true;
    if (g.yearStart == null && g.yearEnd == null) return null;
    const y = Number(year);
    const start = g.yearStart ?? -Infinity, end = g.yearEnd ?? currentYear;
    return y >= start && y <= end;
  }

  /**
   * Busca generaciones. Cada palabra de la consulta debe coincidir (prefijo) con el
   * modelo o la generación, o ser un año dentro del intervalo. Con año seleccionado,
   * se excluyen generaciones fuera de intervalo; las que no tienen años se conservan.
   */
  function matchTokens(g, q) {
    let score = 0;
    for (const t of q) {
      if (g.tokens.includes(t)) { score += norm(g.model).split(' ')[0] === t ? 7 : 5; continue; }
      // "golf 3" también encuentra "Golf III", pero "golf iii" no encuentra "Golf 3 Doors".
      if (/^\d{1,2}$/.test(t) && g.tokens.includes('g' + t)) { score += 4; continue; }
      if (/^\d{4}$/.test(t) && g.yearStart != null && generationCoversYear(g, Number(t))) { score += 4; continue; }
      if (!/^g\d+$/.test(t) && g.tokens.some(x => x.startsWith(t))) { score += 2; continue; }
      return 0;
    }
    return score || 1;
  }

  /**
   * Devuelve un array de generaciones. Si la consulta incluye una denominación de
   * generación (III, Mk3…) que no figura en el catálogo, la propiedad `note` del
   * array lo explica y se muestran los resultados sin ese término, para que el
   * usuario elija por años; nunca se asigna una numeración por orden cronológico.
   */
  function searchGenerations(index, query, {year = null, limit = 80} = {}) {
    let q = searchTokens(query);
    const run = tokens => {
      const out = [];
      for (const g of index.generations) {
        if (year && generationCoversYear(g, year) === false) continue;
        const s = matchTokens(g, tokens);
        if (s) out.push([g, s]);
      }
      if (tokens.length) out.sort((a, b) => b[1] - a[1]);
      return out;
    };
    let res = run(q), note = null;
    const genTokens = q.filter(t => /^g\d+$/.test(t));
    if (!res.length && genTokens.length) {
      q = q.filter(t => !genTokens.includes(t));
      res = run(q);
      note = `El catálogo no usa la denominación ${genTokens.map(t => 'Mk' + t.slice(1)).join(', ')} para estas generaciones. Elige por años de fabricación.`;
    }
    const items = res.slice(0, limit).map(x => x[0]);
    items.note = note;
    items.total = res.length;
    return items;
  }

  /** Años seleccionables de una generación (todos si no constan). */
  function yearOptions(g, currentYear = new Date().getFullYear(), floor = 1900) {
    const end = Math.min(currentYear, g?.yearEnd ?? currentYear);
    const start = g?.yearStart ?? floor;
    const out = [];
    for (let y = end; y >= start; y--) out.push(String(y));
    return out;
  }

  // ------------------------------------------------------------------- motores

  function engineSummary(e) {
    const p = powerInfo(e);
    const cc = displacementCc(e);
    const code = engineCode(e);
    const power = p?.unitKnown ? `${fmt(p.cv)} CV / ${fmt(p.kw, 1)} kW` : p?.hpSource != null ? `${fmt(p.hpSource, 1)} hp/CV (unidad sin verificar)` : null;
    return [shortEngineName(e.label) || e.label, cc != null ? `${fmt(cc)} cm³` : null, power,
      fuelEs(e.fuelType)?.toLowerCase(), code ? `código ${code.value}` : null].filter(Boolean).join(' · ');
  }

  /**
   * Opciones de motor de una generación. Nunca elimina variantes: si dos motores
   * dan el mismo texto se añaden los campos que los distinguen y, si aún coinciden,
   * un número de variante.
   */
  function engineOptions(g) {
    const items = g.engines.map((e, i) => ({id: `${g.id}.${i}`, engine: e, label: engineSummary(e)}));
    const groups = new Map();
    for (const it of items) { if (!groups.has(it.label)) groups.set(it.label, []); groups.get(it.label).push(it); }
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      for (const it of list) {
        const e = it.engine, t = torqueInfo(e);
        const extra = [e.transmission, e.drivetrain, t?.nm != null ? `${t.nm} Nm` : null].filter(Boolean).join(' · ');
        it.label += extra ? ` · ${extra}` : '';
      }
      const again = new Map();
      for (const it of list) { if (!again.has(it.label)) again.set(it.label, []); again.get(it.label).push(it); }
      for (const l2 of again.values()) if (l2.length > 1) l2.forEach((it, i) => { it.label += ` · variante ${i + 1}/${l2.length}`; });
    }
    for (const it of items) {
      it.detail = [it.engine.label, it.engine.transmission, it.engine.drivetrain].filter(Boolean).join(' · ');
    }
    return items;
  }

  // ------------------------------------------------------------------ ficha técnica

  const SECTION_ES = {
    'ENGINE SPECS': 'Motor', 'TRANSMISSION SPECS': 'Transmisión', 'BRAKES SPECS': 'Frenos',
    'DIMENSIONS': 'Dimensiones', 'WEIGHT SPECS': 'Pesos', 'TIRES SPECS': 'Neumáticos',
    'PERFORMANCE SPECS': 'Prestaciones', 'FUEL ECONOMY (NEDC)': 'Consumo (NEDC)',
    'FUEL ECONOMY (WLTP)': 'Consumo (WLTP)', 'FUEL ECONOMY (EPA)': 'Consumo (EPA)',
    'POWER SYSTEM SPECS': 'Sistema eléctrico',
  };

  /**
   * Ficha del motor en español. Cada fila: {k, v, origin}. Las filas sin dato muestran
   * "no consta en la fuente" para los campos que el taller espera ver.
   * units: 'si' | 'imperial' (afecta solo a la presentación de cilindrada y par).
   */
  function engineSheet(e, g, {units = 'si', makeName = '', source = null, extra = null} = {}) {
    const NA = 'no consta en la fuente';
    const rows = [];
    const add = (k, v, origin = null) => rows.push({k, v: v ?? NA, missing: v == null, origin});
    const p = powerInfo(e), t = torqueInfo(e), cc = displacementCc(e), code = engineCode(e), prov = provenance(e);

    add('Denominación', e.label, 'label');
    const wk = extra?.facts ? ` · Wikipedia (${extra.lang})` : '';
    const codesWiki = !code && extra?.facts?.codes?.length
      ? extra.facts.codes.map(c => c.code + (c.period && extra.facts.codes.length > 1 ? ` (${c.period})` : '')).join(' · ') + ' — según Wikipedia; confirmar en el motor'
      : null;
    add('Código de motor', code ? `${code.value}${code.origin === 'usuario' ? ' (aportado por el usuario, sin verificar)' : ''}` : codesWiki, code?.origin || (codesWiki ? 'Wikipedia' : null));
    add('Combustible', fuelEs(e.fuelType) ? `${fuelEs(e.fuelType)}${norm(fuelEs(e.fuelType)) !== norm(e.fuelType) ? ` (fuente: ${e.fuelType})` : ''}` : null, 'fuelType');
    add('Cilindrada', cc == null ? null : units === 'imperial' ? `${fmt(cc)} cm³ (${fmt(cc * CC_TO_IN3, 1)} in³)` : `${fmt(cc)} cm³`, 'displacementCc');
    add('Cilindros', cylindersText(e), 'cylinders');
    const vpc = extra?.facts?.valvesPerCyl, cyl = num(e.cylinders);
    const valvesWiki = !valves(e) && vpc && !Array.isArray(vpc) ? `${cyl ? cyl * vpc + ' (' : ''}${vpc} por cilindro${cyl ? ')' : ''}${wk}` : null;
    add('Válvulas', valves(e) || valvesWiki, valvesWiki ? 'Wikipedia' : null);
    const list = v => Array.isArray(v) ? v.join(' / ') : v;
    for (const [k, label] of [['valvetrain', 'Distribución'], ['mixture', 'Alimentación'], ['aspiration', 'Sobrealimentación'], ['boreStroke', 'Diámetro × carrera'], ['compression', 'Relación de compresión']]) {
      if (extra?.facts?.[k]) rows.push({k: label, v: list(extra.facts[k]) + wk, missing: false, origin: 'Wikipedia', lang: extra.lang});
    }
    if (p?.unitKnown) {
      add(`Potencia${p.scope ? ` (${p.scope})` : ''}`, `${fmt(p.cv)} CV / ${fmt(p.kw, 1)} kW${p.rpm ? ` a ${p.rpm} rpm` : ''}`, p.origin);
      add('Potencia original', [`${fmt(p.kw, 1)} kW`, p.hpSource != null ? `${fmt(p.hpSource, 1)} hp` : null, p.bhpSource != null ? `${fmt(p.bhpSource, 1)} bhp` : null].filter(Boolean).join(' · ') + ' — CV calculados desde kW (×1,35962)', p.origin);
    } else if (p) {
      add('Potencia', `${fmt(p.hpSource, 1)} (${p.note})`, 'powerHp');
    } else add('Potencia', null);
    if (t) {
      const val = units === 'imperial'
        ? `${t.lbft != null ? fmt(t.lbft, 1) : fmt(t.nm * NM_TO_LBFT, 1)} lbf·ft (${fmt(t.nm)} Nm)`
        : `${fmt(t.nm)} Nm`;
      add(`Par máximo del motor${t.scope ? ` (${t.scope})` : ''}`, val + (t.rpm ? ` a ${t.rpm} rpm` : ''), t.raw ? 'specs' : 'torqueNm');
    } else add('Par máximo del motor', null);
    if (g) {
      add('Generación', [g.model, g.name].filter((x, i, a) => i === 0 ? !norm(a[1]).startsWith(norm(x)) : true).join(' · '), 'generation.name');
      add('Años de fabricación (generación)', yearsText(g), 'generation.yearStart/yearEnd');
    }
    if (e.transmission) add('Caja de cambios', transmissionEs(e.transmission), 'transmission');
    if (e.drivetrain) add('Tracción', DRIVE_ES[e.drivetrain] || e.drivetrain, 'drivetrain');

    const sources = [];
    if (extra?.facts) sources.push(`Wikipedia (${extra.lang}): «${extra.title}», CC BY-SA 4.0 — código, válvulas, distribución, alimentación, diámetro × carrera y compresión`);
    if (e.userProvided) sources.push('Dato aportado por el usuario (sin verificar)');
    else {
      if (prov.autoevolution) sources.push('autoevolution.com vía vehicle-makes-models (ODbL 1.0)');
      for (const x of prov.extra) sources.push(`marca de procedencia "${x}" en specs (vehicle-makes-models)`);
      if (!prov.autoevolution && !prov.extra.length) sources.push('vehicle-makes-models (ODbL 1.0)');
    }
    const specs = Object.entries(e.specs || {})
      .filter(([k]) => !/\/(source|count|lastYear|lastRegistration)$/.test(k))
      .map(([k, v]) => {
        const [sec, field] = k.includes(' / ') ? k.split(' / ') : [k.split('/')[0], k.split('/').slice(1).join('/')];
        return {section: SECTION_ES[sec] || sec, field, value: String(v), key: k};
      });
    const compact = [shortEngineName(e.label) || e.label, cc != null ? `${fmt(cc)} cm³` : null,
      p?.unitKnown ? `${fmt(p.cv)} CV / ${fmt(p.kw, 1)} kW` : null, fuelEs(e.fuelType)?.toLowerCase(),
      code ? `código ${code.value}` : extra?.facts?.engineCodes?.length ? `código ${extra.facts.engineCodes.join('/')} (Wikipedia)` : null].filter(Boolean).join(' · ');
    return {compact, rows, specs, sources, commit: source?.commit || null, make: makeName, wikiUrl: extra?.url || null};
  }

  // -------------------------------------------------------- identidad y DeepSearch

  /**
   * Identidad estructurada del vehículo seleccionado. Cada campo es null si no consta.
   * `engineCodes` contiene SOLO códigos explícitos (fuente o usuario), nunca siglas
   * comerciales (TDI, GTI…).
   */
  function vehicleIdentity({brand, brandInCatalog = true, generation = null, modelText = '', year = null, engine = null, engineText = ''}) {
    const p = engine ? powerInfo(engine) : null;
    const code = engine ? engineCode(engine) : null;
    const cc = engine ? displacementCc(engine) : null;
    const id = {
      brand: brand || null,
      model: generation?.model || modelText || null,
      generation: generation ? {name: generation.name, yearStart: generation.yearStart, yearEnd: generation.yearEnd, label: generation.label} : null,
      year: year ? Number(year) : null,
      yearRange: generation && generation.yearStart != null ? [generation.yearStart, generation.yearEnd] : null,
      fuel: engine?.fuelType ?? null,
      fuelEs: engine ? fuelEs(engine.fuelType) : null,
      displacementCc: cc,
      displacementL: cc != null ? (Math.round(cc / 100) / 10).toFixed(1) : null,
      powerKw: p?.unitKnown ? round(p.kw, 1) : null,
      powerCv: p?.unitKnown ? Math.round(p.cv) : null,
      engineName: engine ? shortEngineName(engine.label) || engine.label : engineText || null,
      engineLabel: engine?.label || engineText || null,
      engineCodes: code ? [...new Set(code.value.split(/\s*[\/,]\s*/).filter(Boolean))] : [],
      engineCodeOrigin: code?.origin || null,
      userProvided: {
        brand: !!brand && !brandInCatalog,
        model: !generation && !!modelText,
        engine: !!engine?.userProvided || (!engine && !!engineText),
      },
    };
    return id;
  }

  const DOC_TERMS = {
    en: ['workshop manual', 'factory repair manual', 'technical manual'],
    es: ['manual de taller', 'manual de reparación'],
    de: ['Reparaturleitfaden', 'Werkstatthandbuch', 'Selbststudienprogramm'],
    fr: ["manuel d'atelier", 'revue technique'],
    it: ['manuale officina'],
  };
  const FUEL_TERMS = {
    en: {Diésel: 'diesel', Gasolina: 'petrol'}, es: {Diésel: 'diésel', Gasolina: 'gasolina'},
    de: {Diésel: 'Diesel', Gasolina: 'Benziner'}, fr: {Diésel: 'diesel', Gasolina: 'essence'}, it: {Diésel: 'diesel', Gasolina: 'benzina'},
  };

  /**
   * Consultas documentales alternativas. No impone todos los campos a la vez:
   *  A) marca + modelo + años/año + término documental
   *  B) marca + modelo + cilindrada + combustible + término
   *  C) marca + código de motor confirmado + término (solo si hay código)
   *  D) marca + modelo + kW + término
   * Excluye fichas comerciales con términos negativos en la variante web.
   */
  function deepSearchQueries(id, {operation = '', langs = ['en', 'es', 'de', 'fr', 'it'], negatives = true} = {}) {
    if (!id?.brand || !id?.model) return [];
    const years = id.year ? String(id.year) : id.yearRange ? `${id.yearRange[0]}${id.yearRange[1] ? '-' + id.yearRange[1] : ''}` : '';
    // Nombre de generación sin año ni carrocería ("Golf 3 Doors (1991)" → "Golf").
    const genShort = id.generation
      ? id.generation.name.replace(/\s*\(\d{4}\)\s*$/, '')
        .replace(/\b\d\s*doors?\b|\b(sedan|saloon|hatchback|coupe|wagon|estate|kombi)\b/gi, ' ')
        .replace(/\s+/g, ' ').trim() : '';
    const model = genShort && !norm(genShort).startsWith(norm(id.model)) ? `${id.model} ${genShort}` : (genShort || id.model);
    const neg = negatives ? ' -review -price -for-sale' : '';
    const out = [];
    const push = (lang, kind, parts) => {
      const q = parts.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
      if (q && !out.some(x => x.q === q)) out.push({lang, kind, q});
    };
    for (const lang of langs) {
      const [term] = DOC_TERMS[lang];
      const fuel = FUEL_TERMS[lang]?.[id.fuelEs] || '';
      push(lang, 'vehículo', [id.brand, model, years, term, operation]);
      if (id.displacementL) push(lang, 'cilindrada', [id.brand, id.model, id.displacementL, fuel, term, operation]);
      for (const code of id.engineCodes) push(lang, 'código', [id.brand, code, term, operation]);
    }
    if (id.powerKw != null) push('en', 'potencia', [id.brand, id.model, `${Math.round(id.powerKw)} kW`, DOC_TERMS.en[0], operation]);
    for (const lang of ['en', 'de']) push(lang, 'vehículo', [id.brand, model, DOC_TERMS[lang][1], operation]);
    return out.map(x => ({...x, web: x.q + neg}));
  }

  /**
   * Clasifica un documento encontrado respecto a la identidad: coincidencia de vehículo
   * (marca + modelo) frente a compatibilidad técnica confirmada (código de motor explícito
   * en el documento y en la identidad). Nunca devuelve "confirmada" sin código.
   */
  function documentMatch(text, id) {
    const has = term => {
      const n = norm(term);
      return !!n && (' ' + norm(text) + ' ').includes(' ' + n + ' ');
    };
    const vehicle = has(id.brand) && has(id.model);
    const code = id.engineCodes.find(c => has(c)) || null;
    const displacement = id.displacementL ? has(id.displacementL) : false;
    return {
      vehicle,
      engineCode: code,
      level: vehicle && code ? 'código de motor coincidente (verificar aplicabilidad)' : vehicle ? 'coincidencia de vehículo; motor no confirmado' : code ? 'menciona el código de motor; vehículo no confirmado' : 'sin coincidencia clara',
      displacement,
    };
  }

  // ------------------------------------------------- clasificación de resultados

  const BRAND_SHORT = {'volkswagen': ['vw'], 'mercedes benz': ['mercedes', 'mb'], 'chevrolet': ['chevy'], 'alfa romeo': ['alfa']};
  const MARKETPLACE = /(^|\.)(todocoleccion\.net|ebay\.[a-z.]+|wallapop\.com|milanuncios\.com|amazon\.[a-z.]+|etsy\.com|mercadoli[bv]re\.[a-z.]+|subito\.it|leboncoin\.fr|kleinanzeigen\.de|olx\.[a-z.]+|allegro\.pl|catawiki\.[a-z]+)$/i;
  const MARKET_TEXT = /\b(compra ?venta|subasta|auction|for sale|en venta|zu verkaufen|a vendre)\b/i;
  const SHOP_TEXT = /add(ed)? to (your )?cart|in den warenkorb|warenkorb|a[nñ]adir al carrito|ajouter au panier|checkout|upgrade to download|free trial|buy now|comprar ahora|jetzt kaufen|versandkostenfrei|b[uü]cherversand|precio:|price:|\$\s?\d+[.,]\d{2}|\d+[.,]\d{2}\s?(€|eur)\b/i;
  // Documentos que no son de reparación: manuales de usuario o del propietario, instalación de accesorios,
  // radio y navegación, catálogos, folletos y fichas técnicas.
  const NOT_REPAIR = /\b(owner'?s?|user'?s?|driver'?s?)\W+(manual|handbook|guide|information)|\bmanual (del|de) (propietario|usuario|instrucciones|uso)|libro de (instrucciones|a bordo)|betriebsanleitung|bedienungsanleitung|benutzerhandbuch|notice d.utilisation|manuel (du|de l.)\s?(propri[eé]taire|utilisat)|uso e manutenzione|libretto (uso|istruzioni)|quick (reference|start)|\b(radio|navigation|navi|infotainment|audio|stereo|multimedia)\b|installation (manual|guide|instructions)|manual de instalaci[oó]n|einbauanleitung|\b(brochure|folleto|prospekt|catalog(ue)?|cat[aá]logo|katalog|price ?list|tarifa|specifications?|ficha t[eé]cnica|datenblatt|tasaci[oó]n)\b|\bdespiece\b/i;
  const yearsIn = s => (String(s).match(/(?<!\d)(19[3-9]\d|20[0-4]\d)(?!\d)/g) || []).map(Number);

  /** Tokens del título y de la ruta de la URL (sin dominio ni parámetros). */
  function docTokens(title, url) {
    let path = '';
    try { path = decodeURIComponent(new URL(url).pathname); } catch { path = ''; }
    return {title: norm(title), path: norm(path), all: ' ' + norm(title) + ' ' + norm(path) + ' '};
  }

  /**
   * Decide si un documento encontrado corresponde al vehículo, mirando título y URL
   * (no el cuerpo, que suele traer menús con otros modelos y años).
   *  - rechaza anuncios y subastas;
   *  - exige el modelo en el título o la URL y la marca en título, URL o extracto;
   *  - si el título o la URL dan años y ninguno cae en la generación (±1), lo rechaza;
   *  - marca las tiendas y muros de pago como "pago".
   * Devuelve {keep, reason, access:'libre'|'pago', scope:'generación'|'genérico', rank}.
   */
  /**
   * ¿Manual técnico o de servicio? Los de servicio (Haynes, Chilton, "Service Manual"…)
   * suelen ser más cortos que los técnicos de fábrica, así que también cuenta el tamaño:
   *  - Series para aficionados (Haynes, Chilton, Clymer, So wird's gemacht…): servicio siempre.
   *  - Título "service manual" / "service and repair": servicio, salvo ≥ 500 págs (o ≥ 80 MB sin
   *    páginas), tamaño propio de un manual de fábrica (Bentley, BMW…).
   *  - Términos técnicos (Reparaturleitfaden, Werkstatthandbuch, factory, revue technique…): técnico.
   *  - Resto: < 150 págs (o < 20 MB) → "dudoso" (posible manual de servicio); si no, técnico.
   * Devuelve {kind:'técnico'|'servicio'|'dudoso', reason}.
   */
  const DIY_SERIES = /\bhaynes\b|\bchilton'?s?\b|\bclymer\b|\bowners?'?\s+workshop\s+manual|\bso\s+wird'?s?\s+gemacht\b|jetzt\s+helfe\s+ich\s+mir\s+selbst|\bautobooks?\b|\bgregory'?s\s+(?:service|workshop)/i;
  const SERVICE_TITLE = /\bservice\s*(?:&|and|\+)\s*repair\b|\bservice\s+manuals?\b|\bservice\s+guide\b|\bmanual(?:es)?\s+de\s+servicio\b|\bmanuel\s+de\s+service\b|\bmanuale\s+(?:di\s+)?servizio\b/i;
  const TECH_TITLE = /reparaturleitfaden|werkstatthandbuch|selbststudienprogramm|\bfactory\b|technical\s+manual|revue\s+technique|manual\s+de\s+taller|manuel\s+(?:d.atelier|de\s+r[eé]paration)|\belsa\s?win\b|stromlaufpl[aä]n|wiring\s+diagrams?|esquemas?\s+el[eé]ctricos?/i;
  function manualKind({title = '', text = '', pages = 0, megabytes = 0} = {}) {
    const s = (String(title || '') + ' ' + String(text || '')).replace(/[_-]+/g, ' ');
    const n = Number(pages) || 0, mb = Number(megabytes) || 0;
    const size = n ? n + ' págs' : mb ? (mb < 1 ? mb.toFixed(1).replace('.', ',') : Math.round(mb)) + ' MB' : '';
    if (DIY_SERIES.test(s)) return {kind: 'servicio', reason: 'manual de servicio (Haynes, Chilton…), no es documentación técnica'};
    if (SERVICE_TITLE.test(s)) {
      if (n >= 500 || (!n && mb >= 80)) return {kind: 'técnico', reason: null};
      return {kind: 'servicio', reason: 'manual de servicio' + (size ? ' (' + size + ', menos que un manual técnico de fábrica)' : '') + ', no es documentación técnica'};
    }
    if (TECH_TITLE.test(s)) return {kind: 'técnico', reason: null};
    if (n ? n < 150 : mb ? mb < 20 : true) return {kind: 'dudoso', reason: size ? 'pocas páginas (' + size + '): posible manual de servicio' : 'sin tamaño conocido'};
    return {kind: 'técnico', reason: null};
  }
  function isServiceManual(text, size = {}) {
    return manualKind({text, ...size}).kind === 'servicio';
  }

  function classifyDocument({title = '', url = '', snippet = '', body = ''} = {}, id = {}, size = {}) {
    let host = '';
    try { host = new URL(url).hostname.replace(/^www\./, ''); } catch { host = ''; }
    const t = docTokens(title, url);
    if (MARKETPLACE.test(host) || MARKET_TEXT.test(title)) return {keep: false, reason: 'anuncio o subasta'};
    if (NOT_REPAIR.test(title) || NOT_REPAIR.test(t.path)) return {keep: false, reason: 'no es manual de reparación (usuario, accesorios o catálogo)'};
    for (const s of [title, t.path]) {
      const k = manualKind({title: s, ...size});
      if (k.kind === 'servicio') return {keep: false, reason: k.reason};
    }

    const model = norm(String(id.model || '').split('/')[0]);
    if (model) {
      const parts = model.split(' ').filter(Boolean);
      if (!parts.every(p => t.all.includes(' ' + p + ' '))) return {keep: false, reason: 'el título y la URL no nombran el modelo'};
    }
    const bk = brandKey(id.brand || '');
    if (bk) {
      const names = [bk, ...(BRAND_SHORT[bk] || [])];
      const hay = t.all + ' ' + norm(snippet) + ' ' + norm(host) + ' ';
      if (!names.some(n => hay.includes(' ' + n + ' ') || norm(host).includes(n.replace(/ /g, '')))) return {keep: false, reason: 'no consta la marca'};
    }
    let scope = 'genérico';
    if (id.yearRange && id.yearRange[0] != null) {
      const lo = id.yearRange[0] - 1, hi = (id.yearRange[1] ?? new Date().getFullYear()) + 1;
      const text = title + ' ' + t.path;
      // Intervalos "1974-1984", "2001 to 2005", "1984 thru 1992" y el formato Haynes "(02-08)".
      const ranges = [...String(text).matchAll(/(?<!\d)((?:19|20)\d{2})\s*(?:-|–|—|to|thru|through|a|bis|\s)\s*((?:19|20)\d{2})(?!\d)/gi)].map(m => [Number(m[1]), Number(m[2])]);
      for (const m of String(title).matchAll(/\((\d{2})\s*[-–]\s*(\d{2})\)/g)) {
        const full = n => (n > 40 ? 1900 : 2000) + n;
        ranges.push([full(Number(m[1])), full(Number(m[2]))]);
      }
      const gs = id.yearRange[0], ge = id.yearRange[1] ?? new Date().getFullYear();
      const singles = [...yearsIn(title), ...yearsIn(t.path)].filter(y => !ranges.some(([a, b]) => y === a || y === b));
      if (ranges.length || singles.length) {
        // Intervalos: solapamiento real, sin tolerancia. Años sueltos: ±1 (año modelo frente a fabricación).
        const overlap = ([a, b]) => Math.min(b, ge) - Math.max(a, gs) + 1;
        const best = Math.max(-1, ...ranges.map(overlap));
        const singleOk = singles.some(y => y >= lo && y <= hi);
        if (best < 1 && !singleOk) {
          const shown = [...ranges.map(([a, b]) => `${a}–${b}`), ...singles];
          return {keep: false, reason: `años de otra generación (${[...new Set(shown)].join(', ')})`};
        }
        // Un solo año en común entre intervalos suele ser el año de transición entre generaciones.
        scope = best === 1 && !singleOk && (ge - gs) >= 1 ? 'parcial' : 'generación';
      }
    }
    const paid = SHOP_TEXT.test(String(body).slice(0, 6000)) || SHOP_TEXT.test(snippet)
      || /\/(products?|produkt|p|shop|tienda|store|cart)\//i.test(url) || /\bbest .{0,30}compared\b/i.test(title);
    const rank = (paid ? 2 : 0) + (scope === 'generación' ? 0 : 1);
    if (scope === 'parcial') return {keep: true, reason: null, access: paid ? 'pago' : 'libre', scope, rank: rank + 1};
    return {keep: true, reason: null, access: paid ? 'pago' : 'libre', scope, rank};
  }

  /**
   * ¿Se muestra al usuario? Solo documentos del modelo y, si hay generación, de sus
   * años (en el título o la URL); nunca tiendas ni muros de pago, que no se pueden leer.
   */
  function isOwnModelDocument(cls, id = {}) {
    if (!cls?.keep || cls.access === 'pago') return false;
    return id.yearRange && id.yearRange[0] != null ? cls.scope === 'generación' : true;
  }

  /**
   * Texto completo legible de una página, en su orden original: sin enlaces, imágenes,
   * menús ni avisos de tienda. Conserva los encabezados como líneas propias.
   */
  function readableText(raw, max = 20000) {
    const out = [];
    let n = 0;
    for (let l of String(raw || '')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/data:[^\s)]+/g, ' ')
      .split(/\n+/)) {
      l = l.replace(/^[>*\-\s|]+/, '').replace(/^#+\s*/, '').replace(/\s+/g, ' ').trim();
      if (l.length < 3 || SHOP_TEXT.test(l) || /cookie|skip to|log ?in|sign ?in|newsletter|privacy|datenschutz|impressum|javascript|copyright ©|all rights reserved/i.test(l)) continue;
      if (/^[\W\d_]+$/.test(l)) continue;
      if (out[out.length - 1] === l) continue;
      if (n + l.length > max) break;
      out.push(l);
      n += l.length + 1;
    }
    return out.join('\n');
  }

  /**
   * ¿Manual completo o extracto? Por páginas (metadato imagecount de archive.org o
   * numPages de pdf.js); si no constan, por el tamaño total de los PDF.
   *   completo ≥ 150 págs (o ≥ 20 MB) · parcial 40–149 (o 5–20 MB) · extracto por debajo.
   */
  function manualCompleteness({pages = 0, megabytes = 0} = {}) {
    const n = Number(pages) || 0, mb = Number(megabytes) || 0;
    const level = n ? (n >= 150 ? 'completo' : n >= 40 ? 'parcial' : 'extracto')
      : mb ? (mb >= 20 ? 'completo' : mb >= 5 ? 'parcial' : 'extracto') : 'desconocido';
    return {level, pages: n || null, megabytes: mb || null};
  }

  /** Orden de la lista: completos libres, parciales libres, completos en préstamo; más páginas primero. */
  function manualRank(level, {pages = 0, lending = false} = {}) {
    const tier = lending ? 2 : level === 'completo' ? 0 : level === 'parcial' || level === 'desconocido' ? 1 : 3;
    return tier + (1 - Math.min(Number(pages) || 0, 2000) / 2000) * 0.9;
  }

  /** Nombres con que suele aparecer la marca en documentos ("VW" por Volkswagen). */
  function brandNames(brand) {
    const bk = brandKey(brand);
    return bk ? [bk, ...(BRAND_SHORT[bk] || [])] : [];
  }

  /** Clave para detectar el mismo documento servido desde varios espejos. */
  function documentKey(title) {
    return norm(title).replace(/\b(pdf|download|descargar|manual|manuals?)\b/g, ' ').replace(/\s+/g, ' ').trim();
  }

  /**
   * Extracto legible: quita enlaces, imágenes, menús y avisos de tienda, y prioriza
   * las líneas que nombran el modelo o tratan de procedimientos.
   */
  function cleanExcerpt(raw, id = {}, max = 900) {
    const model = norm(String(id.model || '').split('/')[0]);
    const lines = String(raw || '')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/data:[^\s)]+/g, ' ')
      .split(/\n+/)
      .map(l => l.replace(/^[#>*\-\s|]+/, '').replace(/\s+/g, ' ').trim())
      .filter(l => l.length >= 40 && !SHOP_TEXT.test(l) && !/cookie|skip to|log ?in|sign ?in|newsletter|privacy|datenschutz|impressum|javascript/i.test(l));
    const score = l => (model && norm(l).includes(model) ? 2 : 0) + (/manual|repair|workshop|taller|werkstatt|engine|motor|torque|wiring|diagnos/i.test(l) ? 1 : 0);
    const picked = lines.map((l, i) => [l, score(l), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]);
    let out = '';
    for (const [l] of picked) { if (out.length + l.length > max) break; out += (out ? '\n' : '') + l; }
    return out;
  }

  // ------------------------------------- datos complementarios de motor: Wikipedia

  /** Nombre del modelo tal como lo usa Wikipedia en alemán ("3 Series" → "3er", "C-Class" → "C-Klasse"). */
  function wikiModelName(model) {
    return String(model || '').split('/')[0].trim()
      .replace(/\b(\d)\s*Series\b/i, '$1er').replace(/-?Class\b/i, '-Klasse').replace(/\s+/g, ' ');
  }

  const WIKI_ROWS = [
    ['codes', /^(motorkennbuchstaben?|motorcode|motorkennung|motorbezeichnung|engine code)/i],
    ['period', /^(bauzeitraum|bauzeit|production)/i],
    ['type', /^(motortyp|motorbauart|bauart|engine type)/i],
    ['valves', /ventile|valves/i],
    ['valvetrain', /^(ventilsteuerung|nockenwellenantrieb|valvetrain)/i],
    ['mixture', /^(gemischaufbereitung|einspritzung|fuel system)/i],
    ['aspiration', /^(motoraufladung|aufladung|aspiration)/i],
    ['boreStroke', /^bohrung|^bore/i],
    ['displacement', /^hubraum|^displacement/i],
    ['compression', /^verdichtung|^compression/i],
    ['power', /leistung|^power/i],
    ['torque', /drehmoment|^torque/i],
  ];
  const cellText = c => {
    if (c && typeof c.cloneNode === 'function') { c = c.cloneNode(true); for (const x of c.querySelectorAll('style, sup, .reference')) x.remove(); }
    return String(c?.textContent || '').replace(/\[\d+\]|\[[a-z]\]|\(\d\)/gi, ' ').replace(/\s+/g, ' ').trim();
  };
  const deNum = s => Number(String(s).replace(/\.(?=\d{3}\b)/g, '').replace(',', '.'));

  /** "09.1991–12.1997" → [1991.67, 1997.92]; "1991–1997"; "seit 2004" → [2004, ∞]. */
  function parsePeriod(s) {
    const t = String(s || '');
    const ym = [...t.matchAll(/(?:(\d{1,2})\s*[./]\s*)?((?:19|20)\d{2})/g)].map(m => Number(m[2]) + (m[1] ? (Number(m[1]) - 1) / 12 : 0));
    if (!ym.length) return null;
    const open = /seit|since|desde|ab\b/i.test(t) || /[–-]\s*$/.test(t.trim());
    return [ym[0], ym.length > 1 ? ym[ym.length - 1] + (/\d{1,2}\s*[./]\s*\d{4}\s*$/.test(t.trim()) ? 1 / 12 : 0.999) : open ? Infinity : ym[0] + 0.999];
  }

  /**
   * Lee las tablas técnicas de un artículo de Wikipedia (formato alemán: una columna por
   * motor, filas con etiqueta y celdas con colspan). Devuelve una entrada por columna con
   * los valores tal como aparecen y los números extraídos. `doc` es un Document (DOMParser).
   */
  function parseWikiEngineTables(doc) {
    const out = [];
    for (const table of doc.querySelectorAll('table')) {
      const rows = [...table.rows];
      if (!rows.some(r => /^(motorkennbuchstaben?|motorcode|motorkennung|motorbezeichnung)/i.test(cellText(r.cells[0])))) continue;
      const expand = r => {
        const cells = [...r.cells].slice(1), vals = [];
        for (const c of cells) for (let k = 0; k < (c.colSpan || 1); k++) vals.push(cellText(c));
        return vals;
      };
      // Una tabla puede tener varias secciones; cada una empieza con una fila cuya primera celda está vacía.
      const sections = [];
      for (const r of rows) {
        if (r.cells.length > 1 && !cellText(r.cells[0])) sections.push({header: expand(r), rows: []});
        else if (sections.length) sections[sections.length - 1].rows.push(r);
      }
      if (!sections.length) sections.push({header: expand(rows[0]), rows: rows.slice(1)});
      const cols = [];
      for (const sec of sections) {
        // El ancho lo marca la fila de nombres; una fila con otro ancho se ignora sin perder la sección.
        const width = sec.header.length || Math.max(...sec.rows.map(r => expand(r).length));
        const sc = Array.from({length: width}, (_, i) => ({name: sec.header[i] || ''}));
        for (const r of sec.rows) {
          const label = cellText(r.cells[0]);
          if (!label || r.cells.length < 2) continue;
          const key = WIKI_ROWS.find(([, re]) => re.test(label))?.[0];
          if (!key) continue;
          const vals = expand(r);
          if (vals.length !== width) continue;
          vals.forEach((v, i) => { if (v && v !== '–' && !/^k\.\s?a\.?$/i.test(v) && sc[i][key] == null) sc[i][key] = v; });
        }
        cols.push(...sc);
      }
      for (const c of cols) {
        if (!c.codes) continue;
        const e = {
          name: c.name, codesRaw: c.codes,
          codes: [...new Set(c.codes.split(/\s*[,;/]\s*|\s+(?=[A-Z])/).map(x => x.trim()).filter(x => /^[A-Z0-9][A-Z0-9 .\-]{1,11}$/.test(x) && /[A-Z]/.test(x)))],
          period: parsePeriod(c.period), periodRaw: c.period || null,
          type: c.type || null, valvesPerCyl: c.valves && /^\d+$/.test(c.valves) ? Number(c.valves) : null, valvesRaw: c.valves || null,
          valvetrain: c.valvetrain || null, mixture: c.mixture || null, aspiration: c.aspiration && c.aspiration !== '–' ? c.aspiration : null,
          boreStroke: c.boreStroke || null, compression: c.compression || null,
          displacementCc: (m => m ? deNum(m[1]) : null)(String(c.displacement || '').match(/([\d.]+)\s*cm/)),
          powerKw: (m => m ? deNum(m[1]) : null)(String(c.power || '').match(/([\d,]+)\s*kW/)),
          powerRaw: c.power || null, torqueRaw: c.torque || null,
          torqueNm: (m => m ? deNum(m[1]) : null)(String(c.torque || '').match(/([\d.]+)\s*Nm/)),
        };
        const fuelText = `${e.type || ''} ${e.name} ${e.mixture || ''}`;
        e.fuel = /diesel|\bTDI\b|\bSDI\b|\bTD\b|\bD\b|dCi|HDi|CDTI|CRDi|JTD/i.test(fuelText) ? 'diésel'
          : /otto|benzin|gasolina|\bTSI\b|\bFSI\b|\bGTI\b|vergaser|saugrohr/i.test(fuelText) ? 'gasolina' : null;
        out.push(e);
      }
    }
    return out;
  }

  /**
   * Columnas de Wikipedia que corresponden al motor del catálogo: cilindrada ±15 cm³,
   * potencia ±1,5 kW (o 2 %), combustible compatible y años que solapan con la generación
   * (y con el año elegido, si lo hay). Sin cilindrada o potencia en el catálogo, no se asocia nada.
   */
  function matchWikiEngines(cols, engine, gen = null, year = null) {
    const cc = displacementCc(engine), kw = powerInfo(engine)?.unitKnown ? powerInfo(engine).kw : null;
    if (cc == null || kw == null) return [];
    const fuel = norm(fuelEs(engine.fuelType) || '');
    const want = /diesel|diésel/.test(fuel) ? 'diésel' : /gasolina/.test(fuel) ? 'gasolina' : null;
    const found = cols.filter(c => {
      if (c.displacementCc == null || c.powerKw == null) return false;
      if (Math.abs(c.displacementCc - cc) > 15) return false;
      if (Math.abs(c.powerKw - kw) > Math.max(1.5, kw * 0.02)) return false;
      if (want && c.fuel && c.fuel !== want) return false;
      if (c.period && gen?.yearStart != null) {
        const gs = gen.yearStart, ge = (gen.yearEnd ?? new Date().getFullYear()) + 0.999;
        if (c.period[1] < gs || c.period[0] > ge) return false;
      }
      if (c.period && year) {
        const y = Number(year);
        if (c.period[1] < y || c.period[0] >= y + 1) return false;
      }
      return true;
    });
    // Desempate por la sigla del nombre ("1.9L SDI" frente a "1,9 l D"), solo si deja alguna coincidencia.
    const tags = searchTokens(shortEngineName(engine.label)).filter(t => /[a-z]/.test(t) && !/^\d*l$/.test(t));
    if (tags.length) {
      const named = found.filter(c => { const n = searchTokens(c.name); return tags.every(t => n.includes(t)); });
      if (named.length) return named;
    }
    return found;
  }

  const DE_ES = [
    [/Zahnriemen/gi, 'correa dentada'], [/Steuerkette|Kette/gi, 'cadena'], [/Wirbelkammer-?\s?einspritzung/gi, 'inyección indirecta (precámara)'],
    [/Vorkammer-?\s?einspritzung/gi, 'inyección indirecta (precámara)'], [/Common-Rail-?\s?Einspritzung/gi, 'inyección common rail'],
    [/Pumpe-Düse(-Einspritzung)?/gi, 'inyector-bomba'], [/Direkt-?\s?einspritzung/gi, 'inyección directa'],
    [/Saugrohreinspritzung/gi, 'inyección multipunto'], [/Zentraleinspritzung/gi, 'inyección monopunto'], [/Vergaser/gi, 'carburador'],
    [/Turbolader/gi, 'turbocompresor'], [/Ladeluftkühler/gi, 'intercooler'], [/Kompressor/gi, 'compresor volumétrico'],
    [/Ottomotor/gi, 'gasolina'], [/Dieselmotor/gi, 'diésel'], [/Reihen/gi, 'en línea '],
  ];
  const toEs = v => typeof v === 'string' ? DE_ES.reduce((t, [re, es]) => t.replace(re, es), v).replace(/\s+/g, ' ').trim() : v;

  /** Une las columnas coincidentes en datos para la ficha; lo que difiere entre ellas se lista por código. */
  function wikiEngineFacts(matches) {
    if (!matches.length) return null;
    const same = k => { const v = [...new Set(matches.map(m => m[k]).filter(Boolean))]; return v.length === 1 ? v[0] : v.length ? v : null; };
    return {
      codes: matches.map(m => ({code: m.codes.join(', ') || m.codesRaw, period: m.periodRaw ? m.periodRaw.replace(/(\d{2})\.(\d{4})/g, '$1/$2') : null})),
      engineCodes: [...new Set(matches.flatMap(m => m.codes))],
      valvesPerCyl: same('valvesPerCyl'),
      valvetrain: [same('valvetrain')].flat().filter(Boolean).map(toEs).join(' / ') || null,
      mixture: [same('mixture')].flat().filter(Boolean).map(toEs).join(' / ') || null,
      aspiration: [same('aspiration')].flat().filter(Boolean).map(toEs).join(' / ') || null,
      boreStroke: same('boreStroke'), compression: same('compression'),
      type: [same('type')].flat().filter(Boolean).map(toEs).join(' / ') || null,
    };
  }

  // --------------------------------------------------------------- entrada manual

  /** Motor introducido a mano. Solo guarda lo escrito; nada se infiere. */
  function manualEngine(text) {
    const s = String(text || '').trim();
    if (!s) return null;
    return {label: s, userProvided: true, fuelType: null, displacementCc: null, cylinders: null, powerHp: null, torqueNm: null, specs: {}};
  }

  return {
    KW_TO_CV, HP_TO_KW, norm, searchTokens, brandKey, parsePowerString, powerInfo, torqueInfo, fuelEs,
    cylindersText, displacementCc, engineCode, valves, provenance, shortEngineName, buildMakeIndex,
    yearsText, generationCoversYear, searchGenerations, yearOptions, engineSummary, engineOptions,
    engineSheet, vehicleIdentity, deepSearchQueries, documentMatch, manualEngine,
    classifyDocument, isServiceManual, manualKind, documentKey, cleanExcerpt, isOwnModelDocument, readableText, brandNames, manualCompleteness, manualRank,
    wikiModelName, parsePeriod, parseWikiEngineTables, matchWikiEngines, wikiEngineFacts,
  };
});
