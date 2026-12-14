/**
 * Construye los datos publicables a partir de las exportaciones originales (data/fuente, no se publican).
 *   npm run data
 * Falla si las cifras de la primera auditoría no coinciden con las verificadas.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { csvToObjects, toCsv } from '../src/lib/csv';
import { PRIMERA_AUDITORIA } from '../src/lib/config';
import { detectarMenciones, esHiloDeSteven } from '../src/lib/attribution';
import {
  construirAuditoria, construirRegistros, deduplicar, estadoInicial, figurasDeCampo, leerPertinencia, leerRevision, replicasTextuales,
  type FilaFuente,
} from '../src/lib/pipeline';
import { limpiar, tieneMojibake, repararMojibake, unescapeHtml } from '../src/lib/text';
import { readXlsx, records } from './xlsx';
import type { Evidencia } from '../src/lib/types';

const ROOT = resolve(import.meta.dirname, '..');
const p = (...s: string[]) => resolve(ROOT, ...s);
const FUENTE = p('data/fuente');
const AUD = p(FUENTE, 'Pereira_clasificacion_auditoria.csv');
const BASE = p(FUENTE, 'Pereira_base_depurada_Claude.csv');
const XLSX = p(FUENTE, 'Pereira_escucha_depurada_sentimientos.xlsx');

for (const f of [AUD, BASE, XLSX]) {
  if (!existsSync(f)) {
    console.error(`Falta ${f}. Copia allí los tres archivos originales (no se publican).`);
    process.exit(1);
  }
}

// 1. Integridad de los originales
const manifest = readFileSync(p('data/fuente.sha256'), 'utf8').trim().split('\n');
for (const line of manifest) {
  const [hash, name] = line.split(/\s+/);
  const actual = createHash('sha256').update(readFileSync(p(FUENTE, name))).digest('hex');
  if (actual !== hash) throw new Error(`El archivo ${name} no coincide con el manifiesto SHA-256`);
}

const src = csvToObjects(readFileSync(AUD, 'utf8').replace(/^﻿/, '')) as unknown as FilaFuente[];
const base = csvToObjects(readFileSync(BASE, 'utf8').replace(/^﻿/, ''));
const wb = readXlsx(new Uint8Array(readFileSync(XLSX)));

// 2. Verificación de las cifras de la primera auditoría
const cuenta = (e: string) => src.filter((x) => estadoInicial(x) === e).length;
const incl = src.filter((x) => estadoInicial(x) === 'incluido');
const stevenIncl = incl.filter((x) => figurasDeCampo(x.mencion_directa).includes('steven'));
const propias = stevenIncl.filter((x) => x.publicacion_propia_steven.trim() === 'Sí');
const verificacion = {
  original: src.length,
  incluidos: cuenta('incluido'),
  excluidos: cuenta('excluido'),
  revisar: cuenta('revisar'),
  duplicados: cuenta('duplicado'),
  steven: stevenIncl.length,
  propias: propias.length,
  terceros: stevenIncl.length - propias.length,
};
for (const [k, v] of Object.entries(PRIMERA_AUDITORIA)) {
  if ((verificacion as Record<string, number>)[k] !== v) throw new Error(`Cifra distinta en «${k}»: fuente ${(verificacion as Record<string, number>)[k]} vs esperado ${v}`);
}
const idsBase = new Set(base.map((r) => r.id));
if (idsBase.size !== incl.length || !incl.every((x) => idsBase.has(x.id))) throw new Error('La base depurada no coincide con los incluidos de la auditoría');
const hojaBase = records(wb['Base depurada'] ?? []);
if (hojaBase.length !== 505) throw new Error(`La hoja «Base depurada» tiene ${hojaBase.length} filas`);
const hojaPrioritaria = records(wb['Revision prioritaria'] ?? []).length;
if (hojaPrioritaria !== 118) throw new Error(`La hoja «Revision prioritaria» tiene ${hojaPrioritaria} filas`);

// 3. Deduplicación por ID exacto
const dd = deduplicar(src.map((x) => ({ fila: Number(x.fila_csv), id: x.id })));
const marcadosDup = new Set(src.filter((x) => estadoInicial(x) === 'duplicado').map((x) => Number(x.fila_csv)));
const dupPropios = dd.duplicados.map((d) => d.fila);
const dupCoinciden = dupPropios.length === marcadosDup.size && dupPropios.every((f) => marcadosDup.has(f));

// 4. Revisión y construcción
const per = leerPertinencia(readFileSync(p('data/revision/pertinencia.tsv'), 'utf8'));
const rev = leerRevision(readFileSync(p('data/revision/revision.tsv'), 'utf8'));
const registros = construirRegistros(src, per, rev);
const auditoria = construirAuditoria(src, per);

// 5. Conciliación de atribuciones frente a la primera auditoría
const porFila = new Map(src.map((x) => [Number(x.fila_csv), x]));
const diferencias: { fila: number; auditoria: string; revision: string; variante: string }[] = [];
for (const r of registros) {
  const x = porFila.get(r.f)!;
  const antes = figurasDeCampo(x.mencion_directa).filter((f) => !(r.own && f === 'steven'));
  const antesEstaba = estadoInicial(x) === 'incluido';
  const sinPropias = r.dm;
  const ant = antes.slice().sort().join(',');
  const des = sinPropias.slice().sort().join(',');
  if (!antesEstaba || ant !== des) {
    const m = detectarMenciones(`${x.titulo_original} ${x.texto_original}`, { hiloDe: r.hilo.includes('steven') || esHiloDeSteven(x.url_fuente, x.contexto_hilo_original) ? ['steven'] : [], autor: x.autor });
    diferencias.push({ fila: r.f, auditoria: ant, revision: des, variante: m.map((q) => q.variante).join(' | ') });
  }
}

// 6. Higiene de texto y réplicas
const replicas = replicasTextuales(registros.map((r) => {
  const x = porFila.get(r.f)!;
  return { fila: r.f, autor: x.autor, texto: x.texto_original };
}));
const conMojibake = registros.filter((r) => tieneMojibake(unescapeHtml(porFila.get(r.f)!.texto_original))).map((r) => r.f);
const mojibakeSinReparar = registros.filter((r) => tieneMojibake(repararMojibake(unescapeHtml(porFila.get(r.f)!.texto_original)))).map((r) => r.f);

// 7. Evidencias (texto literal, sin autores privados)
const evTsv = existsSync(p('data/revision/evidencias.tsv')) ? readFileSync(p('data/revision/evidencias.tsv'), 'utf8') : '';
const evidencias: Evidencia[] = [];
for (const line of evTsv.split(/\r?\n/).slice(1).filter(Boolean)) {
  const [fila, etiqueta, contexto, nota, fuenteNombre, desde, hasta] = line.split('\t');
  const x = porFila.get(Number(fila));
  const r = registros.find((q) => q.f === Number(fila));
  if (!x || !r) throw new Error(`Evidencia ${fila} no está en la base final`);
  let texto = limpiar(x.texto_original);
  if (desde || hasta) texto = texto.slice(Number(desde || 0), hasta ? Number(hasta) : undefined).trim();
  // Se enmascaran las menciones a cuentas de terceros; solo se conserva la cuenta pública de Steven.
  texto = texto.replace(/@(?!Steven_Cardenas\b)[\w.-]+/g, '@usuario').replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();
  if (tieneMojibake(texto)) throw new Error(`La evidencia ${fila} contiene mojibake`);
  evidencias.push({
    fila: r.f, id: r.id, fecha: r.d, plataforma: r.p, formato: r.t,
    autor: fuenteNombre || r.a || `Usuario de ${r.p}`, texto, contexto, url: r.u, sg: r.sg, etiqueta, ...(nota ? { nota } : {}),
  });
}

// 7b. Comparación del sentimiento hacia Steven (81 menciones de terceros de la primera auditoría)
const cmp = { revision: {} as Record<string, number>, excel: {} as Record<string, number>, brand24: {} as Record<string, number> };
const suma = (o: Record<string, number>, k: string) => { o[k] = (o[k] ?? 0) + 1; };
for (const r of registros) {
  if (!r.dm.includes('steven') || r.own) continue;
  const x = porFila.get(r.f)!;
  if (estadoInicial(x) !== 'incluido' || !figurasDeCampo(x.mencion_directa).includes('steven')) continue;
  suma(cmp.revision, r.ss!);
  const e = x.sentimiento_hacia_steven.trim().toLowerCase();
  suma(cmp.excel, e.startsWith('posi') ? 'p' : e.startsWith('nega') ? 'n' : e.startsWith('neut') ? 'u' : 'd');
  suma(cmp.brand24, r.b24);
}

// 7c. Términos recurrentes (se cuentan en el texto original de los registros pertinentes)
const TERMINOS: [string, RegExp][] = [
  ['Predial', /predial/i],
  ['Demoliciones', /demolici/i],
  ['Seguros y aseguradoras', /seguros?\b|aseguradora|fasecolda|superfinanciera/i],
  ['Fondo Milagro', /fondo milagro/i],
  ['Subsidios y arriendo', /arriendo|subsidio/i],
  ['Empleo y nómina', /desempleo|empleos?\b|n[oó]mina/i],
  ['Pico y placa', /pico y placa/i],
  ['Aeropuerto', /aeropuerto/i],
];
const textoDe = (f: number) => limpiar(`${porFila.get(f)!.titulo_original} ${porFila.get(f)!.texto_original}`);
const terminos = TERMINOS.map(([label, re]) => ({ label, n: registros.filter((r) => re.test(textoDe(r.f))).length })).sort((a, b) => b.n - a.n);
const origenes: Record<string, number> = {};
for (const r of registros) origenes[r.origen] = (origenes[r.origen] ?? 0) + 1;

// 8. Resumen de verificación y escritura
const motivos = (pref: string) => src.filter((x) => estadoInicial(x) === 'excluido' && x.motivo.startsWith(pref)).length;
const resumen = {
  generado: new Date().toISOString().slice(0, 10),
  primeraAuditoria: verificacion,
  idsUnicos: dd.unicos.length,
  duplicadosPorId: dd.duplicados.length,
  duplicadosCoinciden: dupCoinciden,
  exclusiones: {
    busquedaAjena: motivos('Búsqueda ajena'),
    sinVinculo: motivos('Sin vinculación'),
    homonimoDeportivo: motivos('Homónimo'),
  },
  revision: {
    reincluidos: [...per.values()].filter((x) => x.decision === 'incluir').length,
    excluidos: [...per.values()].filter((x) => x.decision === 'excluir').length,
    finales: registros.length,
    origenes,
  },
  terminos,
  comparacionSteven: cmp,
  replicasTextuales: replicas.length,
  textosConMojibake: conMojibake.length,
  mojibakeSinReparar: mojibakeSinReparar.length,
  diferenciasAtribucion: diferencias,
};
mkdirSync(p('src/data'), { recursive: true });
mkdirSync(p('public/data'), { recursive: true });
writeFileSync(p('src/data/registros.json'), JSON.stringify(registros));
writeFileSync(p('src/data/evidencias.json'), JSON.stringify(evidencias, null, 1));
writeFileSync(p('src/data/resumen.json'), JSON.stringify(resumen, null, 1));
writeFileSync(
  p('public/data/auditoria.csv'),
  toCsv([
    ['fila', 'id', 'fecha', 'plataforma', 'tipo', 'estado_primera_auditoria', 'estado_final', 'cambio', 'motivo', 'enlace'],
    ...auditoria.map((a) => [a.fila, a.id, a.fecha, a.plataforma, a.tipo, a.inicial, a.final, a.cambio, a.motivo, a.url]),
  ]),
);
console.log(JSON.stringify({ verificacion, revision: resumen.revision, exclusiones: resumen.exclusiones, replicas: replicas.length, mojibake: conMojibake.length, sinReparar: mojibakeSinReparar.length, diferencias: diferencias.length }, null, 1));
console.log('Diferencias de atribución:');
for (const d of diferencias) console.log(' ', d.fila, `[${d.auditoria}] -> [${d.revision}]`, d.variante);
