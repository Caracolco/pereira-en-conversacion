/**
 * Construye los datos publicables a partir de las exportaciones originales (data/fuente, no se publican).
 *   npm run data
 * Falla si las cifras verificadas de la primera auditoría o de la exportación completa no coinciden.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { csvToObjects, toCsv } from '../src/lib/csv';
import { PRIMERA_AUDITORIA, EXPORTACION_COMPLETA } from '../src/lib/config';
import { detectarMenciones, esHiloDeSteven } from '../src/lib/attribution';
import {
  construirAuditoria, construirRegistros, deduplicar, estadoInicial, figurasDeCampo, filasRepetidas, leerPertinencia, leerRevision, replicasTextuales,
  type FilaFuente,
} from '../src/lib/pipeline';
import { limpiar, tieneMojibake, repararMojibake, unescapeHtml } from '../src/lib/text';
import { readXlsx, records } from './xlsx';
import type { Evidencia } from '../src/lib/types';

const ROOT = resolve(import.meta.dirname, '..');
const p = (...s: string[]) => resolve(ROOT, ...s);
const FUENTE = p('data/fuente');
const NUEVA = p(FUENTE, 'Brand24_STEVEN_CARDENAS_20260915-20261214.csv');
const AUD = p(FUENTE, 'Pereira_clasificacion_auditoria.csv');
const BASE = p(FUENTE, 'Pereira_base_depurada_Claude.csv');
const XLSX = p(FUENTE, 'Pereira_escucha_depurada_sentimientos.xlsx');

for (const f of [NUEVA, AUD, BASE, XLSX]) {
  if (!existsSync(f)) {
    console.error(`Falta ${f}. Copia allí los archivos originales (no se publican).`);
    process.exit(1);
  }
}

// 1. Integridad de los originales
for (const line of readFileSync(p('data/fuente.sha256'), 'utf8').trim().split('\n')) {
  const [hash, name] = line.split(/\s+/);
  const actual = createHash('sha256').update(readFileSync(p(FUENTE, name))).digest('hex');
  if (actual !== hash) throw new Error(`El archivo ${name} no coincide con el manifiesto SHA-256`);
}

const leerCsv = (f: string, d = ',') => csvToObjects(readFileSync(f, 'utf8').replace(/^﻿/, ''), d);
const nueva = leerCsv(NUEVA, ';');
const vieja = leerCsv(AUD) as unknown as (FilaFuente & { palabras_clave_captura: string })[];
const base = leerCsv(BASE);
const wb = readXlsx(new Uint8Array(readFileSync(XLSX)));

// 2. Primera auditoría (1.575 registros), verificada desde el origen
const cuenta = (e: string) => vieja.filter((x) => estadoInicial(x) === e).length;
const incl = vieja.filter((x) => estadoInicial(x) === 'incluido');
const stevenIncl = incl.filter((x) => figurasDeCampo(x.mencion_directa).includes('steven'));
const propias = stevenIncl.filter((x) => x.publicacion_propia_steven.trim() === 'Sí');
const verificacion = {
  original: vieja.length,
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
if (records(wb['Base depurada'] ?? []).length !== 505) throw new Error('La hoja «Base depurada» no tiene 505 filas');
if (records(wb['Revision prioritaria'] ?? []).length !== 118) throw new Error('La hoja «Revision prioritaria» no tiene 118 filas');

// 3. Exportación completa (5.216 registros)
const idsVieja = new Set(vieja.map((x) => x.id));
const idsNueva = new Set(nueva.map((r) => r.id));
const nuevos = [...idsNueva].filter((i) => !idsVieja.has(i));
const exportacion = {
  registros: nueva.length,
  idsUnicos: idsNueva.size,
  filasRepetidas: nueva.length - idsNueva.size,
  idsNuevos: nuevos.length,
  idsPrimeraAuditoria: [...idsVieja].filter((i) => idsNueva.has(i)).length,
};
for (const [k, v] of Object.entries(EXPORTACION_COMPLETA)) {
  if ((exportacion as Record<string, number>)[k] !== v) throw new Error(`Cifra distinta en la exportación «${k}»: ${(exportacion as Record<string, number>)[k]} vs esperado ${v}`);
}
if (exportacion.idsPrimeraAuditoria !== idsVieja.size) throw new Error('Hay IDs de la primera auditoría que no están en la exportación completa');

// 4. Filas de trabajo: exportación completa + datos de la primera auditoría cuando existen
const viejaPorId = new Map<string, (typeof vieja)[number]>();
for (const x of vieja) if (!viejaPorId.has(x.id)) viejaPorId.set(x.id, x);
const src: FilaFuente[] = nueva.map((r, i) => {
  const v = viejaPorId.get(r.id);
  return {
    fila_csv: String(i + 1),
    id: r.id,
    fecha: r['Created'],
    tipo: r['Specific type'],
    plataforma: r['Domain group'],
    pais_etiquetado: r['Country'],
    autor: r['Author'],
    texto_original: r['Content of posts'],
    titulo_original: r['Title'],
    contexto_hilo_original: r['Context'],
    url_fuente: r['Link to the source'],
    hilo_id: r['Thread ID'],
    mencion_directa: v?.mencion_directa ?? '',
    figuras_en_contexto: v?.figuras_en_contexto ?? '',
    publicacion_propia_steven: v?.publicacion_propia_steven ?? '',
    estado_pertinencia: v?.estado_pertinencia ?? '',
    motivo: v?.motivo ?? '',
    sentimiento_brand24: r['Sentiment'],
    tema_sugerido: v?.tema_sugerido ?? '',
    sentimiento_hacia_steven: v?.sentimiento_hacia_steven ?? '',
  };
});

// 5. Deduplicación por ID exacto (se conserva la primera fila)
const dd = deduplicar(src.map((x) => ({ fila: Number(x.fila_csv), id: x.id })));
const marcadosDup = new Set(vieja.filter((x) => estadoInicial(x) === 'duplicado').map((x) => x.id));
const dupCoinciden = dd.duplicados.every((d) => marcadosDup.has(d.id));

// 6. Revisión y construcción
const per = leerPertinencia(readFileSync(p('data/revision/pertinencia.tsv'), 'utf8'));
const rev = leerRevision(readFileSync(p('data/revision/revision.tsv'), 'utf8'));
const registros = construirRegistros(src, per, rev);
const auditoria = construirAuditoria(src, per);
const porFila = new Map(src.map((x) => [Number(x.fila_csv), x]));

// 7. Conciliación de atribuciones frente a la primera auditoría (solo IDs ya auditados)
const diferencias: { fila: number; auditoria: string; revision: string; variante: string }[] = [];
for (const r of registros) {
  const x = porFila.get(r.f)!;
  if (!viejaPorId.has(x.id)) continue;
  const antes = figurasDeCampo(x.mencion_directa).filter((f) => !(r.own && f === 'steven'));
  const ant = antes.slice().sort().join(',');
  const des = r.dm.slice().sort().join(',');
  if (estadoInicial(x) !== 'incluido' || ant !== des) {
    const m = detectarMenciones(`${x.titulo_original} ${x.texto_original}`, { hiloDe: r.hilo.includes('steven') || esHiloDeSteven(x.url_fuente, x.contexto_hilo_original) ? ['steven'] : [], autor: x.autor });
    diferencias.push({ fila: r.f, auditoria: ant, revision: des, variante: m.map((q) => q.variante).join(' | ') });
  }
}

// 8. Higiene de texto y réplicas
const replicas = replicasTextuales(registros.map((r) => ({ fila: r.f, autor: porFila.get(r.f)!.autor, texto: porFila.get(r.f)!.texto_original })));
const conMojibake = registros.filter((r) => tieneMojibake(unescapeHtml(porFila.get(r.f)!.texto_original))).map((r) => r.f);
const mojibakeSinReparar = registros.filter((r) => tieneMojibake(repararMojibake(unescapeHtml(porFila.get(r.f)!.texto_original)))).map((r) => r.f);

// 9. Evidencias (texto literal, sin autores privados)
const evTsv = existsSync(p('data/revision/evidencias.tsv')) ? readFileSync(p('data/revision/evidencias.tsv'), 'utf8') : '';
const evidencias: Evidencia[] = [];
for (const line of evTsv.split(/\r?\n/).slice(1).filter(Boolean)) {
  const [fila, etiqueta, contexto, tono, fuenteNombre, desde, hasta] = line.split('\t');
  const x = porFila.get(Number(fila));
  const r = registros.find((q) => q.f === Number(fila));
  if (!x || !r) throw new Error(`Evidencia ${fila} no está en la base final`);
  let texto = limpiar(x.texto_original);
  if (desde || hasta) {
    // «desde» y «hasta» pueden ser posiciones o fragmentos literales del texto; los recortes se marcan con «…».
    const full = texto;
    let ini = 0;
    let fin = full.length;
    if (desde) ini = Number.isNaN(Number(desde)) ? full.indexOf(desde) : Number(desde);
    if (hasta) fin = Number.isNaN(Number(hasta)) ? full.indexOf(hasta) + hasta.length : Number(hasta);
    if (ini < 0 || fin < hasta.length) throw new Error(`Evidencia ${fila}: no se encuentra el fragmento indicado`);
    texto = `${ini > 0 ? '[…] ' : ''}${full.slice(ini, fin).trim()}${fin < full.length ? ' […]' : ''}`;
  }
  // Se enmascaran las menciones a cuentas de terceros; solo se conserva la cuenta pública de Steven.
  texto = texto.replace(/@steven c[aá]rdenas/gi, 'Steven Cárdenas').replace(/@(?!Steven_Cardenas\b)[\w.-]+/g, '@usuario').replace(/^@Steven_Cardenas\s+/i, '').replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();
  if (tieneMojibake(texto)) throw new Error(`La evidencia ${fila} contiene mojibake`);
  evidencias.push({
    fila: r.f, id: r.id, fecha: r.d, plataforma: r.p, formato: r.t,
    autor: fuenteNombre || r.a || `Usuario de ${r.p}`, texto, contexto, url: x.url_fuente, sg: r.sg, etiqueta, ...(tono ? { tono: tono as Evidencia['tono'] } : {}),
  });
}

// 10. Términos recurrentes (se cuentan en el texto original de los registros pertinentes)
const TERMINOS: [string, RegExp][] = [
  ['Demoliciones', /demolici/i],
  ['Predial e impuestos', /predial|impuestos?\b/i],
  ['Seguros y aseguradoras', /seguros?\b|aseguradora|fasecolda|superfinanciera/i],
  ['Fondo Milagro', /fondo milagro/i],
  ['Subsidios y arriendo', /arriendo|arrend|subsidio|canon/i],
  ['Empleo y nómina', /desempleo|empleos?\b|n[oó]mina|trabajo/i],
  ['Pico y placa', /pico y placa/i],
  ['Aeropuerto', /aeropuerto/i],
  ['Movilidad y vías', /movilidad|malla vial|trancon|transporte|v[ií]as?\b/i],
  ['Salud', /hospital|salud|urgencias/i],
  ['Servicios públicos', /servicios p[uú]blicos|energ[ií]a|agua\b|aseo/i],
];
const textoDe = (f: number) => limpiar(`${porFila.get(f)!.titulo_original} ${porFila.get(f)!.texto_original}`);
const terminos = TERMINOS.map(([label, re]) => ({ label, n: registros.filter((r) => re.test(textoDe(r.f))).length })).sort((a, b) => b.n - a.n);
const origenes: Record<string, number> = {};
for (const r of registros) origenes[r.origen] = (origenes[r.origen] ?? 0) + 1;

// 11. Resúmenes
const contar = (k: (a: (typeof auditoria)[number]) => string) => {
  const o: Record<string, number> = {};
  for (const a of auditoria) o[k(a)] = (o[k(a)] ?? 0) + 1;
  return o;
};
const incluidosNuevos = auditoria.filter((a) => a.final === 'incluido' && a.inicial === 'nuevo').length;
const excluidosNuevos = auditoria.filter((a) => a.final === 'excluido' && a.inicial === 'nuevo');
const motivoNuevos: Record<string, number> = {};
for (const a of excluidosNuevos) motivoNuevos[a.motivo.split(':')[0]] = (motivoNuevos[a.motivo.split(':')[0]] ?? 0) + 1;

const interno = {
  generado: new Date().toISOString().slice(0, 10),
  primeraAuditoria: verificacion,
  exportacionCompleta: exportacion,
  duplicadosPorId: dd.duplicados.length,
  duplicadosCoinciden: dupCoinciden,
  decisiones: { porEstadoFinal: contar((a) => a.final), porCambio: contar((a) => a.cambio), incluidosNuevos, excluidosNuevos: excluidosNuevos.length, motivoExcluidosNuevos: motivoNuevos },
  origenes,
  replicasTextuales: replicas.length,
  textosConMojibake: conMojibake.length,
  mojibakeSinReparar: mojibakeSinReparar.length,
  diferenciasAtribucion: diferencias,
};
const resumen = {
  generado: interno.generado,
  exportacion: { registros: exportacion.registros, idsUnicos: exportacion.idsUnicos },
  pertinentes: registros.length,
  terminos,
};
mkdirSync(p('src/data'), { recursive: true });
mkdirSync(p('data/auditoria'), { recursive: true });
writeFileSync(p('src/data/registros.json'), JSON.stringify(registros));
writeFileSync(p('src/data/evidencias.json'), JSON.stringify(evidencias, null, 1));
writeFileSync(p('src/data/resumen.json'), JSON.stringify(resumen, null, 1));
writeFileSync(p('data/auditoria/resumen_interno.json'), JSON.stringify(interno, null, 1));
writeFileSync(
  p('data/auditoria/auditoria.csv'),
  toCsv([
    ['fila', 'id', 'fecha', 'plataforma', 'tipo', 'estado_primera_auditoria', 'estado_final', 'cambio', 'motivo'],
    ...auditoria.map((a) => [a.fila, a.id, a.fecha, a.plataforma, a.tipo, a.inicial, a.final, a.cambio, a.motivo]),
  ]),
);
console.log(JSON.stringify({ verificacion, exportacion, final: registros.length, repetidas: filasRepetidas(src).size, decisiones: interno.decisiones, origenes, replicas: replicas.length, mojibake: conMojibake.length, sinReparar: mojibakeSinReparar.length }, null, 1));
console.log('Diferencias de atribución frente a la primera auditoría (solo IDs ya auditados):', diferencias.length);
for (const d of diferencias) console.log(' ', d.fila, `[${d.auditoria}] -> [${d.revision}]`, d.variante);
