/**
 * Artefactos publicados (src/data, public/data): cifras de la auditoría, coherencia interna,
 * evidencias verificables y ausencia de datos personales o credenciales.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { csvToObjects } from '../src/lib/csv';
import { tieneMojibake } from '../src/lib/text';
import { PRIMERA_AUDITORIA, FIGURAS } from '../src/lib/config';
import { buildStory, EVIDENCIAS, REGISTROS, RESUMEN } from '../src/report/story';
import type { FiguraId } from '../src/lib/types';

const raiz = new URL('../', import.meta.url).pathname;
const leer = (p: string) => readFileSync(join(raiz, p), 'utf8');
const auditoria = csvToObjects(leer('public/data/auditoria.csv'));
const story = buildStory();

describe('cifras de la primera auditoría', () => {
  it('reproducen los valores informados: 1.575 / 505 / 1.059 / 7 / 4', () => {
    expect(RESUMEN.primeraAuditoria).toMatchObject({ original: 1575, incluidos: 505, excluidos: 1059, revisar: 7, duplicados: 4 });
    expect(PRIMERA_AUDITORIA).toMatchObject({ original: 1575, incluidos: 505, excluidos: 1059, revisar: 7, duplicados: 4 });
    expect(505 + 1059 + 7 + 4).toBe(1575);
  });

  it('Steven: 118 registros = 37 publicaciones propias + 81 menciones directas de terceros', () => {
    expect(RESUMEN.primeraAuditoria).toMatchObject({ steven: 118, propias: 37, terceros: 81 });
    expect(37 + 81).toBe(118);
  });

  it('la auditoría pública tiene una fila por registro original y cuadra con la primera auditoría', () => {
    expect(auditoria).toHaveLength(1575);
    const por = (k: string, v: string) => auditoria.filter((r) => r[k] === v).length;
    expect(por('estado_primera_auditoria', 'incluido')).toBe(505);
    expect(por('estado_primera_auditoria', 'excluido')).toBe(1059);
    expect(por('estado_primera_auditoria', 'revisar')).toBe(7);
    expect(por('estado_primera_auditoria', 'duplicado')).toBe(4);
  });

  it('los cuatro duplicados adicionales son IDs repetidos y se conserva la primera fila', () => {
    expect(RESUMEN.duplicadosPorId).toBe(4);
    expect(RESUMEN.duplicadosCoinciden).toBe(true);
    expect(RESUMEN.idsUnicos).toBe(1571);
    expect(new Set(REGISTROS.map((r) => r.id)).size).toBe(REGISTROS.length);
  });

  it('los 1.059 excluidos se desglosan sin residuo', () => {
    const e = RESUMEN.exclusiones;
    expect(e.busquedaAjena + e.sinVinculo + e.homonimoDeportivo).toBe(1059);
  });
});

describe('revisión de pertinencia', () => {
  it('base final = 505 + reincorporados − excluidos en la revisión', () => {
    const r = RESUMEN.revision;
    expect(505 + r.reincluidos - r.excluidos).toBe(r.finales);
    expect(REGISTROS).toHaveLength(r.finales);
    expect(story.total).toBe(r.finales);
  });

  it('cada cambio de decisión queda en la auditoría con su motivo', () => {
    const cambios = auditoria.filter((r) => r.cambio !== 'ninguno');
    expect(cambios).toHaveLength(RESUMEN.revision.reincluidos + RESUMEN.revision.excluidos);
    for (const c of cambios) expect(c.motivo.length, `fila ${c.fila}`).toBeGreaterThan(5);
    expect(auditoria.filter((r) => r.estado_final === 'incluido')).toHaveLength(REGISTROS.length);
  });

  it('los 7 pendientes de pertinencia siguen fuera de la base', () => {
    const pendientes = auditoria.filter((r) => r.estado_primera_auditoria === 'revisar');
    expect(pendientes).toHaveLength(7);
    for (const p of pendientes) expect(p.estado_final).not.toBe('incluido');
  });

  it('todos los registros finales están dentro del período analizado', () => {
    for (const r of REGISTROS) {
      expect(r.d >= story.period.from && r.d <= story.period.to, `${r.f}: ${r.d}`).toBe(true);
    }
  });
});

describe('coherencia de la base', () => {
  it('Steven: propias + terceros = total y las series suman lo mismo', () => {
    const s = story.steven;
    expect(s.own + s.third).toBe(s.total);
    expect(s.total).toBe(REGISTROS.filter((r) => r.own || r.dm.includes('steven')).length);
    expect(story.months.reduce((a, m) => a + m.steven, 0)).toBe(s.total);
  });

  it('meses, semanas, plataformas y formatos suman el total', () => {
    expect(story.months.reduce((a, m) => a + m.total, 0)).toBe(story.total);
    expect(story.weekly.reduce((a, w) => a + w.total, 0)).toBe(story.total);
    expect(story.platforms.reduce((a, p) => a + p.n, 0)).toBe(story.total);
    expect(story.formats.reduce((a, f) => a + f.n, 0)).toBe(story.total);
  });

  it('el sentimiento hacia Steven solo se asigna a menciones directas de terceros', () => {
    for (const r of REGISTROS) {
      const directaDeTercero = !r.own && r.dm.includes('steven');
      if (r.ss) expect(directaDeTercero, `fila ${r.f}`).toBe(true);
      else expect(directaDeTercero, `fila ${r.f}`).toBe(false);
    }
    expect(Object.values(story.steven.ss).reduce((a, n) => a + n, 0)).toBe(story.steven.third);
  });

  it('el sentimiento hacia otra figura solo existe si el texto la nombra', () => {
    for (const r of REGISTROS) {
      for (const f of Object.keys(r.sf ?? {}) as FiguraId[]) {
        if (f === 'steven') continue;
        expect(r.dm, `fila ${r.f} ${f}`).toContain(f);
      }
    }
  });

  it('las figuras sin menciones directas no aparecen en la base', () => {
    const n = (f: FiguraId) => REGISTROS.filter((r) => r.dm.includes(f)).length;
    expect(n('grisales')).toBe(0);
    expect(n('merheg')).toBe(0);
    for (const f of story.figures) expect(f.direct).toBe(n(f.id));
    for (const f of story.figures) expect(f.medios + f.usuarios).toBe(f.direct);
  });

  it('los sentimientos revisados suman el total y son distintos de los de Brand24', () => {
    expect(Object.values(story.sentiment.revision).reduce((a, n) => a + n, 0)).toBe(story.total);
    expect(Object.values(story.sentiment.brand24).reduce((a, n) => a + n, 0)).toBe(story.total);
    expect(JSON.stringify(story.sentiment.revision)).not.toBe(JSON.stringify(story.sentiment.brand24));
    const cmp = RESUMEN.comparacionSteven.revision;
    expect(Object.values(cmp).reduce((a, n) => a + n, 0)).toBe(RESUMEN.primeraAuditoria.terceros);
  });

  it('la crítica a la ciudad y la dirigida a figuras se reparte sin contar dos veces', () => {
    expect(story.critics.reduce((a, c) => a + c.n, 0)).toBe(story.negativeN);
    const g = story.critGroups;
    expect(g.electoral + g.ciudad + g.otros).toBe(story.negativeN);
    expect(story.negativeN).toBe(REGISTROS.filter((r) => r.sg === 'N').length);
  });

  it('las figuras con baja cobertura están descritas sin afirmar candidaturas inscritas', () => {
    expect(FIGURAS).toHaveLength(6);
    for (const f of FIGURAS) {
      expect(f.estado, f.nombre).not.toMatch(/candidat[oa] inscrit[oa]\b(?!.*(no|sin))/i);
      expect(f.cobertura.length).toBeGreaterThan(10);
    }
  });
});

describe('evidencias', () => {
  const cuerpo = (e: (typeof EVIDENCIAS)[number]) => `${e.texto} ${e.contexto} ${e.etiqueta}`;

  it('entre seis y nueve comentarios, con enlace, fecha, plataforma y contexto', () => {
    expect(EVIDENCIAS.length).toBeGreaterThanOrEqual(6);
    expect(EVIDENCIAS.length).toBeLessThanOrEqual(9);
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

  it('el tono mostrado coincide con la clasificación revisada del registro', () => {
    for (const e of EVIDENCIAS) {
      const r = REGISTROS.find((x) => x.f === e.fila)!;
      expect(e.sg, `fila ${e.fila}`).toBe(r.sg);
    }
  });

  it('muestran más de un tono y al menos un caso que no es crítica a Steven', () => {
    expect(new Set(EVIDENCIAS.map((e) => e.sg)).size).toBeGreaterThanOrEqual(3);
    expect(EVIDENCIAS.some((e) => /no es crítica a Steven/i.test(e.etiqueta))).toBe(true);
    expect(EVIDENCIAS.some((e) => /alegaci[oó]n, no hecho probado/i.test(e.etiqueta))).toBe(true);
  });

  it('los textos son literales: sin codificación dañada, sin enlaces ni menciones de terceros', () => {
    for (const e of EVIDENCIAS) {
      expect(tieneMojibake(cuerpo(e)), `fila ${e.fila}`).toBe(false);
      expect(e.texto, `fila ${e.fila}`).not.toMatch(/https?:\/\//);
    }
  });
});

describe('conclusiones', () => {
  it('máximo cinco, con cifras verificables y sin predicciones electorales', () => {
    expect(story.conclusions.length).toBeLessThanOrEqual(5);
    expect(story.conclusions.length).toBeGreaterThanOrEqual(3);
    for (const c of story.conclusions) {
      const t = `${c.title} ${c.text}`;
      expect(t).toMatch(/\d/);
      expect(t).not.toMatch(/ganar[áa]|ganador|favorit|probabilidad de (ganar|triunfo)|ventaja electoral|encuesta/i);
      expect(t).not.toMatch(/intención de voto (de|a favor)|representa a (la )?(población|ciudadan)/i);
    }
  });

  it('reconocen explícitamente los límites de la muestra', () => {
    const texto = story.conclusions.map((c) => `${c.title} ${c.text}`).join(' ');
    expect(texto).toMatch(/no (representa|mide|permite)|límite|cobertura|muestra/i);
  });
});

describe('privacidad y credenciales', () => {
  const publicos = ['src/data/registros.json', 'src/data/evidencias.json', 'src/data/resumen.json', 'public/data/auditoria.csv'];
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

  it('la auditoría pública no contiene textos ni autores, y el enlace solo se conserva para registros incluidos', () => {
    expect(Object.keys(auditoria[0]).sort()).toEqual(['cambio', 'enlace', 'estado_final', 'estado_primera_auditoria', 'fecha', 'fila', 'id', 'motivo', 'plataforma', 'tipo']);
    for (const r of auditoria) if (r.enlace) expect(r.estado_final, `fila ${r.fila}`).toBe('incluido');
  });

  it('los archivos originales de Brand24 no se versionan', () => {
    const ignore = leer('.gitignore');
    expect(ignore).toMatch(/data\/fuente\/\*/);
    expect(rastreados.filter((f) => f.startsWith('data/fuente/') && !f.endsWith('.gitkeep'))).toEqual([]);
    expect(leer('data/fuente.sha256')).toMatch(/[0-9a-f]{64}/);
  });
});
