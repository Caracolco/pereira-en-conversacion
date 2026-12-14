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
import { deduplicar, estadoInicial, figurasDeCampo, leerPertinencia, type FilaFuente } from '../src/lib/pipeline';
import { EXPORTACION_COMPLETA, PRIMERA_AUDITORIA } from '../src/lib/config';
import { REGISTROS } from '../src/report/story';

const raiz = new URL('../', import.meta.url).pathname;
const AUD = join(raiz, 'data/fuente/Pereira_clasificacion_auditoria.csv');
const NUEVA = join(raiz, 'data/fuente/Brand24_STEVEN_CARDENAS_20260915-20261214.csv');
const hay = existsSync(AUD) && existsSync(NUEVA);
const leerCsv = (f: string, d = ',') => csvToObjects(readFileSync(f, 'utf8').replace(/^﻿/, ''), d);

describe.skipIf(!hay)('originales de Brand24', () => {
  const vieja = hay ? (leerCsv(AUD) as unknown as FilaFuente[]) : [];
  const nueva = hay ? leerCsv(NUEVA, ';') : [];
  const per = hay ? leerPertinencia(readFileSync(join(raiz, 'data/revision/pertinencia.tsv'), 'utf8')) : new Map();
  const porId = new Map<string, { r: Record<string, string>; fila: number }>();
  nueva.forEach((r, i) => {
    if (!porId.has(r.id)) porId.set(r.id, { r, fila: i + 1 });
  });

  it('integridad: los archivos coinciden con el manifiesto SHA-256', () => {
    for (const l of readFileSync(join(raiz, 'data/fuente.sha256'), 'utf8').trim().split('\n')) {
      const [h, n] = l.split(/\s+/);
      expect(createHash('sha256').update(readFileSync(join(raiz, 'data/fuente', n))).digest('hex'), n).toBe(h);
    }
  });

  it('cifras de la primera exportación: 1.575 / 505 / 1.059 / 7 / 4 y Steven 118 = 37 + 81', () => {
    const c = (e: string) => vieja.filter((x) => estadoInicial(x) === e).length;
    expect(vieja).toHaveLength(PRIMERA_AUDITORIA.original);
    expect([c('incluido'), c('excluido'), c('revisar'), c('duplicado')]).toEqual([505, 1059, 7, 4]);
    const steven = vieja.filter((x) => estadoInicial(x) === 'incluido' && figurasDeCampo(x.mencion_directa).includes('steven'));
    const propias = steven.filter((x) => x.publicacion_propia_steven.trim() === 'Sí');
    expect([steven.length, propias.length, steven.length - propias.length]).toEqual([118, 37, 81]);
  });

  it('cifras de la exportación completa: 5.216 registros, 3.641 IDs nuevos y los 1.571 anteriores incluidos', () => {
    const ids = new Set(nueva.map((r) => r.id));
    const idsViejos = new Set(vieja.map((x) => x.id));
    expect(nueva).toHaveLength(EXPORTACION_COMPLETA.registros);
    expect(ids.size).toBe(EXPORTACION_COMPLETA.idsUnicos);
    expect([...ids].filter((i) => !idsViejos.has(i))).toHaveLength(EXPORTACION_COMPLETA.idsNuevos);
    expect([...idsViejos].every((i) => ids.has(i))).toBe(true);
  });

  it('deduplicación: 4 filas con ID repetido, se conserva la primera y quedan registradas', () => {
    const { unicos, duplicados } = deduplicar(nueva.map((r, i) => ({ fila: i + 1, id: r.id })));
    expect(duplicados).toHaveLength(4);
    expect(unicos).toHaveLength(5212);
    for (const d of duplicados) expect(d.de).toBeLessThan(d.fila);
    const registradas = readFileSync(join(raiz, 'data/revision/pertinencia.tsv'), 'utf8').split('\n').slice(1).map((l) => l.split('\t')).filter((c) => c[5] === 'duplicado').map((c) => Number(c[1])).sort((a, b) => a - b);
    expect(registradas).toEqual(duplicados.map((d) => d.fila).sort((a, b) => a - b));
  });

  it('la base final solo tiene IDs únicos de la exportación, dentro del período', () => {
    expect(new Set(REGISTROS.map((r) => r.id)).size).toBe(REGISTROS.length);
    for (const r of REGISTROS) {
      const o = porId.get(r.id);
      expect(o, r.id).toBeTruthy();
      expect(o!.fila, r.id).toBe(r.f);
    }
  });

  it('ningún registro de la base final es de la Pereira de Machala (Ecuador) ni trae señales de México o Guatemala', () => {
    for (const r of REGISTROS) {
      const x = porId.get(r.id)!.r;
      const t = `${x['Content of posts']} ${x['Title']} ${x['Context']}`;
      expect(t, `fila ${r.f}`).not.toMatch(/machala/i);
      const h = evaluarHomonimia(t);
      // Solo se tolera la señal débil «otro municipio colombiano» (p. ej. quien compara el aeropuerto con el de Armenia).
      if (h.homonimo) expect(h.motivo, `fila ${r.f}`).toMatch(/municipio colombiano/i);
    }
    expect(REGISTROS.filter((r) => evaluarHomonimia(`${porId.get(r.id)!.r['Content of posts']} ${porId.get(r.id)!.r['Title']} ${porId.get(r.id)!.r['Context']}`).homonimo).length).toBeLessThanOrEqual(3);
  });

  it('exclusión de homónimos: «Juan Carlos Valencia Grisales» (caso criminal) no cuenta como Juan Carlos Valencia', () => {
    expect(detectarMenciones('Capturan a Juan Carlos Valencia Grisales, alias Boca de Pato')).toEqual([]);
    for (const r of REGISTROS) {
      const t = porId.get(r.id)!.r['Content of posts'];
      expect(t, `fila ${r.f}`).not.toMatch(/Juan Carlos Valencia Grisales/i);
    }
  });

  it('las menciones directas de la base final nacen del texto, no de las palabras clave', () => {
    for (const r of REGISTROS) {
      const x = porId.get(r.id)!.r;
      const hilo = esHiloDeSteven(x['Link to the source'], x['Context']) ? (['steven'] as const) : [];
      const dm = detectarMenciones(`${x['Title']} ${x['Content of posts']}`, { autor: x['Author'], hiloDe: [...hilo] }).map((m) => m.figura);
      for (const f of r.dm) expect(dm, `fila ${r.f}`).toContain(f);
      if (r.own) expect(esCuentaPropiaSteven(x['Author'], r.p)).toBe(true);
    }
  });

  it('atribución: «Estiven», «Doctor Cárdenas» y «Steven» a secas cuentan solo dentro de su hilo', () => {
    expect(detectarMenciones('Estiven, gracias por todo', { hiloDe: ['steven'] }).map((m) => m.figura)).toEqual(['steven']);
    expect(detectarMenciones('Estiven, gracias por todo')).toEqual([]);
    expect(detectarMenciones('Steven Gracias por todos sus contenidos', { hiloDe: ['steven'] }).map((m) => m.figura)).toEqual(['steven']);
    expect(detectarMenciones('Steven Gallego marcó dos goles', { hiloDe: ['steven'] })).toEqual([]);
    expect(detectarMenciones('Mario Trejos habló del tema').map((m) => m.figura)).toEqual(['trejos']);
  });

  it('recuperación de Steven: las menciones directas de la primera exportación se siguen detectando por el texto', () => {
    const idsStevenAntes = vieja.filter((x) => estadoInicial(x) === 'incluido' && figurasDeCampo(x.mencion_directa).includes('steven')).map((x) => x.id);
    const enBase = new Map(REGISTROS.map((r) => [r.id, r]));
    const hallados = idsStevenAntes.filter((i) => enBase.get(i)?.dm.includes('steven') || enBase.get(i)?.own);
    expect(hallados.length).toBeGreaterThanOrEqual(117);
  });

  it('cada exclusión tiene un motivo escrito y los registros excluidos no están en la base', () => {
    const base = new Set(REGISTROS.map((r) => r.id));
    for (const p of per.values()) {
      expect(p.motivo.length, p.id).toBeGreaterThan(10);
      if (p.decision === 'excluir') expect(base.has(p.id), p.id).toBe(false);
      else expect(base.has(p.id), p.id).toBe(true);
    }
  });
});
