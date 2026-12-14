/**
 * Artefactos publicados (src/data) y resúmenes internos (data/auditoria): cifras de las exportaciones,
 * coherencia interna, sentimientos, evidencias verificables y ausencia de datos personales o credenciales.
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { csvToObjects } from '../src/lib/csv';
import { tieneMojibake } from '../src/lib/text';
import { EXPORTACION_COMPLETA, FIGURAS, PERIODO, PRIMERA_AUDITORIA } from '../src/lib/config';
import { buildStory, EVIDENCIAS, REGISTROS, RESUMEN, esPropia, mencionDe } from '../src/report/story';
import type { FiguraId } from '../src/lib/types';

const raiz = new URL('../', import.meta.url).pathname;
const leer = (p: string) => readFileSync(join(raiz, p), 'utf8');
const auditoria = csvToObjects(leer('data/auditoria/auditoria.csv'));
const interno = JSON.parse(leer('data/auditoria/resumen_interno.json'));
const story = buildStory();

describe('cifras de las exportaciones', () => {
  it('primera exportación: 1.575 / 505 / 1.059 / 7 / 4 y Steven 118 = 37 propias + 81 de terceros', () => {
    expect(interno.primeraAuditoria).toMatchObject({ original: 1575, incluidos: 505, excluidos: 1059, revisar: 7, duplicados: 4, steven: 118, propias: 37, terceros: 81 });
    expect(PRIMERA_AUDITORIA).toMatchObject(interno.primeraAuditoria);
    expect(505 + 1059 + 7 + 4).toBe(1575);
    expect(37 + 81).toBe(118);
  });

  it('exportación completa: 5.216 registros, 5.212 IDs únicos, 4 repetidos y 3.641 IDs nuevos', () => {
    expect(interno.exportacionCompleta).toEqual(EXPORTACION_COMPLETA);
    expect(EXPORTACION_COMPLETA).toMatchObject({ registros: 5216, idsUnicos: 5212, filasRepetidas: 4, idsNuevos: 3641, idsPrimeraAuditoria: 1571 });
    expect(RESUMEN.exportacion).toEqual({ registros: 5216, idsUnicos: 5212 });
    expect(EXPORTACION_COMPLETA.idsNuevos + EXPORTACION_COMPLETA.idsPrimeraAuditoria).toBe(EXPORTACION_COMPLETA.idsUnicos);
  });

  it('la deduplicación por ID coincide con las filas repetidas y se conserva la primera', () => {
    expect(interno.duplicadosPorId).toBe(4);
    expect(interno.duplicadosCoinciden).toBe(true);
    expect(new Set(REGISTROS.map((r) => r.id)).size).toBe(REGISTROS.length);
    expect(auditoria.filter((r) => r.estado_final === 'duplicado')).toHaveLength(4);
  });

  it('la auditoría interna tiene una fila por registro original y cuadra con la base final', () => {
    expect(auditoria).toHaveLength(5216);
    const por = (k: string, v: string) => auditoria.filter((r) => r[k] === v).length;
    expect(por('estado_final', 'incluido')).toBe(3446);
    expect(por('estado_final', 'excluido')).toBe(1766);
    expect(por('estado_final', 'duplicado')).toBe(4);
    expect(interno.decisiones.porEstadoFinal).toEqual({ incluido: 3446, excluido: 1766, duplicado: 4 });
    expect(RESUMEN.pertinentes).toBe(3446);
    expect(REGISTROS).toHaveLength(3446);
    expect(story.total).toBe(3446);
  });

  it('cada cambio de decisión queda registrado con su motivo y los pendientes de la primera ronda no entran', () => {
    for (const r of auditoria) expect(r.motivo.length, `fila ${r.fila}`).toBeGreaterThan(5);
    const c = interno.decisiones.porCambio;
    expect(c.nueva + c.ninguno + c.reincluido + c.excluido_en_revision).toBe(5216);
    expect(interno.decisiones.incluidosNuevos + interno.decisiones.excluidosNuevos).toBe(c.nueva);
    const ids = new Set(REGISTROS.map((r) => r.id));
    for (const r of auditoria.filter((x) => x.estado_primera_auditoria === 'revisar')) expect(ids.has(r.id), r.id).toBe(false);
  });

  it('todos los registros finales están dentro del período analizado', () => {
    for (const r of REGISTROS) {
      expect(r.d >= PERIODO.desde && r.d <= PERIODO.hasta, `fila ${r.f} ${r.d}`).toBe(true);
    }
  });
});

describe('coherencia de la base', () => {
  it('Steven: propias + terceros = total, y coincide con el conteo directo', () => {
    expect(story.steven.own).toBe(REGISTROS.filter((r) => r.own).length);
    expect(story.steven.third).toBe(REGISTROS.filter((r) => mencionDe(r, 'steven')).length);
    expect(story.steven.total).toBe(story.steven.own + story.steven.third);
    expect([story.steven.own, story.steven.third]).toEqual([410, 203]);
  });

  it('meses, semanas y plataformas suman el total', () => {
    expect(story.months.reduce((a, m) => a + m.total, 0)).toBe(story.total);
    expect(story.weekly.reduce((a, w) => a + w.total, 0)).toBe(story.total);
    expect(story.peaks).toHaveLength(2);
    const otras = story.weekly.filter((w) => !story.peaks.includes(w));
    for (const p of story.peaks) for (const w of otras) expect(p.total).toBeGreaterThanOrEqual(w.total);
  });

  it('el sentimiento hacia Steven existe solo en menciones directas de terceros y todas lo tienen', () => {
    for (const r of REGISTROS) {
      const directaDeTercero = mencionDe(r, 'steven');
      expect(Boolean(r.ss), `fila ${r.f}`).toBe(directaDeTercero);
    }
    expect(story.steven.opiniones.reduce((a, o) => a + o.n, 0)).toBe(story.steven.third);
    expect(story.steven.opiniones.map((o) => o.n)).toEqual([78, 38, 77, 10]);
  });

  it('una queja contra la Alcaldía, el Gobierno o la ciudad no se cuenta como crítica a Steven', () => {
    for (const r of REGISTROS) if (['A', 'G', 'C'].includes(r.obj) && r.ss) expect(['n', 'p'], `fila ${r.f}`).not.toContain(r.ss);
  });

  it('el sentimiento hacia otra figura solo existe si el texto la nombra', () => {
    for (const r of REGISTROS) for (const f of Object.keys(r.sf ?? {}) as FiguraId[]) if (f !== 'steven') expect(r.dm, `fila ${r.f} ${f}`).toContain(f);
  });

  it('las figuras: cifras reales, Merheg sin menciones y Grisales con una', () => {
    const n = (f: FiguraId) => REGISTROS.filter((r) => mencionDe(r, f)).length;
    expect(story.figures).toHaveLength(6);
    for (const f of story.figures) expect(f.n).toBe(n(f.id));
    expect(Object.fromEntries(story.figures.map((f) => [f.id, f.n]))).toEqual({ steven: 203, toro: 43, valencia: 37, trejos: 5, grisales: 1, merheg: 0 });
  });

  it('las publicaciones de las cuentas de las figuras no cuentan como lo que dice la gente', () => {
    expect(story.terceros).toBe(REGISTROS.filter((r) => !esPropia(r)).length);
    expect(story.terceros).toBeLessThan(story.total);
    for (const t of story.topics) expect(t.n).toBeLessThanOrEqual(story.terceros);
  });

  it('las figuras con baja cobertura están descritas sin afirmar candidaturas inscritas', () => {
    expect(FIGURAS).toHaveLength(6);
    for (const f of FIGURAS) {
      expect(f.estado, f.nombre).not.toMatch(/candidat[oa] inscrit[oa]\b(?!.*(no|sin))/i);
      expect(f.cobertura.length).toBeGreaterThan(10);
    }
    expect(FIGURAS.find((f) => f.id === 'grisales')!.cobertura).not.toMatch(/Sin menciones/i);
  });
});

describe('evidencias', () => {
  const cuerpo = (e: (typeof EVIDENCIAS)[number]) => `${e.texto} ${e.contexto} ${e.etiqueta}`;
  const TONO_A_SS = { favorable: 'p', critico: 'n', neutral: 'u', mixto: 'm' } as const;

  it('entre cuatro y cinco comentarios, con enlace, fecha, plataforma y contexto', () => {
    expect(EVIDENCIAS.length).toBeGreaterThanOrEqual(4);
    expect(EVIDENCIAS.length).toBeLessThanOrEqual(5);
    for (const e of EVIDENCIAS) {
      expect(e.url, `fila ${e.fila}`).toMatch(/^https:\/\//);
      expect(e.fecha, `fila ${e.fila}`).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(e.plataforma, `fila ${e.fila}`).toBeTruthy();
      expect(e.contexto.length, `fila ${e.fila}`).toBeGreaterThan(15);
      expect(e.texto.length, `fila ${e.fila}`).toBeGreaterThan(20);
    }
  });

  it('cada evidencia existe en la base final y coincide en ID, fecha y plataforma', () => {
    for (const e of EVIDENCIAS) {
      const r = REGISTROS.find((x) => x.f === e.fila);
      expect(r, `fila ${e.fila}`).toBeTruthy();
      expect(r!.id).toBe(e.id);
      expect(r!.d).toBe(e.fecha);
      expect(r!.p).toBe(e.plataforma);
    }
  });

  it('el tono mostrado coincide con el sentimiento dirigido a Steven revisado a mano', () => {
    for (const e of EVIDENCIAS) {
      const r = REGISTROS.find((x) => x.f === e.fila)!;
      expect(e.tono, `fila ${e.fila}`).toBeTruthy();
      expect(r.ss, `fila ${e.fila}`).toBe(TONO_A_SS[e.tono!]);
      expect(r.origen, `fila ${e.fila}`).toMatch(/^manual-/);
    }
  });

  it('muestran más de un tono: favorables, críticos y una pregunta', () => {
    const tonos = new Set(EVIDENCIAS.map((e) => e.tono));
    expect(tonos.has('favorable') && tonos.has('critico')).toBe(true);
    expect(tonos.size).toBeGreaterThanOrEqual(3);
  });

  it('los textos son literales: sin codificación dañada, sin enlaces ni menciones de terceros y los recortes se marcan', () => {
    for (const e of EVIDENCIAS) {
      expect(tieneMojibake(cuerpo(e)), `fila ${e.fila}`).toBe(false);
      expect(e.texto, `fila ${e.fila}`).not.toMatch(/https?:\/\//);
      expect(e.texto.replace(/@(Steven_Cardenas|usuario)/g, ''), `fila ${e.fila}`).not.toMatch(/@\w/);
    }
  });
});

describe('hallazgos', () => {
  it('son cinco, con cifra, sin predicciones electorales ni inferencias de voto', () => {
    expect(story.hallazgos).toHaveLength(5);
    for (const h of story.hallazgos) {
      expect(h.cifra, h.title).toMatch(/\d/);
      const t = `${h.title} ${h.text}`;
      expect(t).not.toMatch(/ganar[áa]|ganador|favorit|probabilidad de (ganar|triunfo)|ventaja electoral/i);
      expect(t).not.toMatch(/votar[áa]n|apoyo electoral|intención de voto (de|a favor)|representa a (la )?(población|ciudadan)/i);
    }
  });

  it('las cifras de los hallazgos coinciden con la base', () => {
    const [vis, conv, ciudad, percep, limite] = story.hallazgos;
    expect(vis.cifra).toBe('613');
    expect(vis.text).toContain('410');
    expect(vis.text).toContain('203');
    expect(conv.cifra).toBe(`${Math.round(story.peaksShare)} %`);
    expect(ciudad.text).toContain(`${Math.round(story.cityShare)} %`);
    expect(percep.text).toMatch(/78 menciones son favorables y 38 críticas/);
    expect(limite.text).toMatch(/No mide a toda la ciudad ni la intención de voto/);
  });

  it('las acusaciones de terceros se presentan como lo que dice quien escribe, no como hechos', () => {
    const t = story.hallazgos.map((h) => h.text).join(' ');
    expect(t).not.toMatch(/\b(robó|robaron|corrupt[oa]s? probad|fue condenad|cometió)/i);
    const crit = story.steven.opiniones.find((o) => o.key === 'crit')!;
    expect(crit.frase).toMatch(/^Lo critican por/);
  });
});

describe('privacidad y credenciales', () => {
  const publicos = ['src/data/registros.json', 'src/data/evidencias.json', 'src/data/resumen.json'];
  const rastreados: string[] = [];
  const recorrer = (dir: string) => {
    for (const n of readdirSync(join(raiz, dir))) {
      if (['node_modules', 'dist', '.git', 'fuente', 'fuente.local'].includes(n)) continue;
      const rel = join(dir, n);
      if (statSync(join(raiz, rel)).isDirectory()) recorrer(rel);
      else if (/\.(ts|tsx|json|csv|tsv|md|html|yml|yaml|py|js|cjs|css)$/.test(n) && n !== 'package-lock.json') rastreados.push(rel);
    }
  };
  recorrer('.');

  it('los artefactos publicados no traen correos, teléfonos ni credenciales', () => {
    for (const f of publicos) {
      const t = leer(f);
      expect(t, f).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
      expect(t, f).not.toMatch(/ghp_[A-Za-z0-9]{20,}|github_pat_|sk-[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|nvapi-|Bearer\s+[A-Za-z0-9._-]{20,}/);
    }
  });

  it('los textos citados y los motivos no traen teléfonos', () => {
    const telefono = /(?<![\d/])(\+?57[\s-]?)?3\d{2}[\s-]?\d{3}[\s-]?\d{4}(?!\d)/;
    for (const e of EVIDENCIAS) expect(`${e.texto} ${e.contexto}`, `fila ${e.fila}`).not.toMatch(telefono);
    for (const r of auditoria) expect(r.motivo, `fila ${r.fila}`).not.toMatch(telefono);
  });

  it('el código y la documentación del repositorio no contienen credenciales', () => {
    expect(rastreados.length).toBeGreaterThan(20);
    for (const f of rastreados) {
      const t = leer(f);
      expect(t, f).not.toMatch(/ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|gh[ousr]_[A-Za-z0-9]{30,}|AKIA[0-9A-Z]{16}|nvapi-[A-Za-z0-9_-]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----/);
    }
  });

  it('la base derivada no incluye textos ni autores ciudadanos; solo medios, instituciones o la cuenta de Steven', () => {
    for (const r of REGISTROS) {
      expect(Object.keys(r), `fila ${r.f}`).not.toContain('texto');
      if (r.a) expect(r.a, `fila ${r.f}`).not.toMatch(/^@/);
    }
    const conAutor = REGISTROS.filter((r) => r.a !== null);
    expect(conAutor.length).toBeLessThan(REGISTROS.length * 0.5);
  });

  it('la auditoría interna no contiene textos, autores ni enlaces', () => {
    expect(Object.keys(auditoria[0]).sort()).toEqual(['cambio', 'estado_final', 'estado_primera_auditoria', 'fecha', 'fila', 'id', 'motivo', 'plataforma', 'tipo']);
  });

  it('no se publica ninguna descarga de auditoría en el sitio', () => {
    const publico = existsSync(join(raiz, 'public')) ? readdirSync(join(raiz, 'public'), { recursive: true }).map(String) : [];
    expect(publico.filter((f) => /auditor|brand24|\.csv$/i.test(f))).toEqual([]);
    expect(leer('src/report/Report.tsx')).not.toMatch(/auditoria\.csv|download/);
  });

  it('los archivos originales de Brand24 no se versionan', () => {
    const ignore = leer('.gitignore');
    expect(ignore).toMatch(/data\/fuente\/\*/);
    expect(rastreados.filter((f) => f.startsWith('data/fuente/') && !f.endsWith('.gitkeep'))).toEqual([]);
    expect(leer('data/fuente.sha256')).toMatch(/[0-9a-f]{64}/);
  });
});
