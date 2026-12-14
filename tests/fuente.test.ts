/**
 * Pruebas contra las exportaciones originales (data/fuente, no versionadas).
 * Se omiten si los archivos no están; en el repositorio público corren las pruebas sobre los artefactos derivados.
 */
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { csvToObjects } from '../src/lib/csv';
import { detectarMenciones, esCuentaPropiaSteven, esHiloDeSteven, evaluarHomonimia } from '../src/lib/attribution';
import { deduplicar, estadoInicial, figurasDeCampo, type FilaFuente } from '../src/lib/pipeline';
import { REGISTROS } from '../src/report/story';

const raiz = new URL('../', import.meta.url).pathname;
const AUD = join(raiz, 'data/fuente/Pereira_clasificacion_auditoria.csv');
const hay = existsSync(AUD);

describe.skipIf(!hay)('originales de Brand24', () => {
  const src = hay ? (csvToObjects(readFileSync(AUD, 'utf8').replace(/^﻿/, '')) as unknown as FilaFuente[]) : [];
  const filaDe = (x: FilaFuente) => Number(x.fila_csv);

  it('integridad: los tres archivos coinciden con el manifiesto SHA-256', () => {
    for (const l of readFileSync(join(raiz, 'data/fuente.sha256'), 'utf8').trim().split('\n')) {
      const [h, n] = l.split(/\s+/);
      expect(createHash('sha256').update(readFileSync(join(raiz, 'data/fuente', n))).digest('hex'), n).toBe(h);
    }
  });

  it('cifras de la primera auditoría', () => {
    const c = (e: string) => src.filter((x) => estadoInicial(x) === e).length;
    expect(src).toHaveLength(1575);
    expect([c('incluido'), c('excluido'), c('revisar'), c('duplicado')]).toEqual([505, 1059, 7, 4]);
    const steven = src.filter((x) => estadoInicial(x) === 'incluido' && figurasDeCampo(x.mencion_directa).includes('steven'));
    const propias = steven.filter((x) => x.publicacion_propia_steven.trim() === 'Sí');
    expect([steven.length, propias.length, steven.length - propias.length]).toEqual([118, 37, 81]);
  });

  it('la deduplicación por ID reproduce los 4 duplicados adicionales', () => {
    const { duplicados } = deduplicar(src.map((x) => ({ fila: filaDe(x), id: x.id })));
    expect(duplicados).toHaveLength(4);
    const marcados = src.filter((x) => estadoInicial(x) === 'duplicado').map(filaDe).sort((a, b) => a - b);
    expect(duplicados.map((d) => d.fila).sort((a, b) => a - b)).toEqual(marcados);
  });

  it('ningún registro de la base final queda con señales de la Pereira de Machala (Ecuador)', () => {
    const finales = new Set(REGISTROS.map((r) => r.f));
    for (const x of src.filter((y) => finales.has(filaDe(y)))) {
      expect(`${x.texto_original} ${x.contexto_hilo_original}`, `fila ${x.fila_csv}`).not.toMatch(/machala/i);
    }
  });

  it('las menciones directas de la base final nacen del texto, no de las palabras clave', () => {
    for (const r of REGISTROS) {
      const x = src.find((y) => filaDe(y) === r.f)!;
      const hilo = esHiloDeSteven(x.url_fuente, x.contexto_hilo_original) ? (['steven'] as const) : [];
      const dm = detectarMenciones(x.texto_original, { autor: x.autor, hiloDe: [...hilo] }).map((m) => m.figura);
      for (const f of r.dm) expect(dm, `fila ${r.f}`).toContain(f);
      if (r.own) expect(esCuentaPropiaSteven(x.autor, r.p)).toBe(true);
    }
  });

  it('recuperación de Steven: casi todas las menciones directas de la primera auditoría se detectan por el texto', () => {
    const stevenAud = src.filter((x) => estadoInicial(x) === 'incluido' && figurasDeCampo(x.mencion_directa).includes('steven'));
    const hallados = stevenAud.filter((x) => detectarMenciones(x.texto_original, { autor: x.autor, hiloDe: ['steven'] }).some((m) => m.figura === 'steven'));
    expect(hallados.length).toBeGreaterThanOrEqual(117);
  });

  it('los registros excluidos por homónimo no están en la base final', () => {
    const finales = new Set(REGISTROS.map((r) => r.f));
    const homonimos = src.filter((x) => estadoInicial(x) === 'excluido' && /^(hom[oó]nimo|b[uú]squeda ajena)/i.test(x.motivo));
    expect(homonimos.length).toBe(870 + 76);
    const reincorporados = new Set(
      readFileSync(join(raiz, 'data/revision/pertinencia.tsv'), 'utf8').split('\n').slice(1).map((l) => l.split('\t')).filter((c) => c[2] === 'incluir').map((c) => Number(c[0])),
    );
    expect(reincorporados.size).toBe(39);
    for (const x of homonimos) {
      const enBase = finales.has(filaDe(x));
      // Solo puede estar en la base si la revisión lo reincorporó con motivo y el texto no trae señales de otro territorio.
      if (!enBase) continue;
      expect(reincorporados.has(filaDe(x)), `fila ${x.fila_csv}`).toBe(true);
      expect(evaluarHomonimia(`${x.texto_original} ${x.contexto_hilo_original}`).homonimo, `fila ${x.fila_csv}`).toBe(false);
    }
  });
});
