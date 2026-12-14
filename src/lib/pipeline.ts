import type { Flag, EstadoAuditoria, FilaAuditoria, Formato, FiguraId, Obj, Origen, Plataforma, Registro, Sg, SentimientoB24, Ss, TemaId } from './types';
import { autorPublico, esCuentaPropiaSteven, esHiloDeSteven, detectarMenciones, figuraPropia, FIGURAS_ORDEN } from './attribution';
import { EXCEL_TEMA, FIGURA_NOMBRE, TEMA_REGLAS } from './config';
import { limpiar } from './text';

export interface FilaFuente {
  fila_csv: string;
  id: string;
  fecha: string;
  tipo: string;
  plataforma: string;
  pais_etiquetado: string;
  autor: string;
  texto_original: string;
  titulo_original: string;
  contexto_hilo_original: string;
  url_fuente: string;
  hilo_id: string;
  mencion_directa: string;
  figuras_en_contexto: string;
  publicacion_propia_steven: string;
  estado_pertinencia: string;
  motivo: string;
  sentimiento_brand24: string;
  tema_sugerido: string;
  sentimiento_hacia_steven: string;
}

export interface Revision {
  id: string;
  fila: number;
  sg: Sg;
  obj: Obj;
  ss?: Ss;
  sf?: Partial<Record<FiguraId, Ss>>;
  origen: Origen;
  flag?: Flag;
  nota: string;
}

export interface Pertinencia {
  id: string;
  fila: number;
  /** Estado en la primera auditoría; «nuevo» para los IDs que solo están en la exportación completa. */
  primera: string;
  decision: 'incluir' | 'excluir';
  motivo: string;
  via: string;
}

const NOMBRE_A_ID: Record<string, FiguraId> = {
  'steven cárdenas': 'steven',
  'cristian toro': 'toro',
  'juan carlos valencia': 'valencia',
  'jorge mario trejos': 'trejos',
  'paola andrea grisales': 'grisales',
  'habib merheg': 'merheg',
};

export function figurasDeCampo(campo: string): FiguraId[] {
  return campo.split(';').map((s) => NOMBRE_A_ID[s.trim().toLowerCase()]).filter(Boolean) as FiguraId[];
}

export function normalizarPlataforma(p: string): Plataforma {
  if (/twitter|^x\b/i.test(p)) return 'X';
  if (/facebook/i.test(p)) return 'Facebook';
  if (/tiktok/i.test(p)) return 'TikTok';
  if (/instagram/i.test(p)) return 'Instagram';
  if (/audio|video|youtube|podcast/i.test(p)) return 'Audio y video';
  return 'Sitios web';
}

export function normalizarFormato(t: string): Formato {
  if (/comment/i.test(t)) return 'Comentario';
  if (/article|news/i.test(t)) return 'Artículo';
  if (/^video|reel/i.test(t)) return 'Video';
  return 'Publicación';
}

export function normalizarSentimientoB24(s: string): SentimientoB24 {
  const v = s.trim().toUpperCase();
  if (v.startsWith('POS')) return 'positivo';
  if (v.startsWith('NEG')) return 'negativo';
  if (v.startsWith('NEU')) return 'neutral';
  return 'vacio';
}

/** Deduplica por ID exacto y conserva la primera fila. Los comentarios con ID distinto se conservan. */
export function deduplicar<T extends { fila: number; id: string }>(filas: T[]): { unicos: T[]; duplicados: { fila: number; id: string; de: number }[] } {
  const visto = new Map<string, number>();
  const unicos: T[] = [];
  const duplicados: { fila: number; id: string; de: number }[] = [];
  for (const r of [...filas].sort((a, b) => a.fila - b.fila)) {
    const previa = visto.get(r.id);
    if (previa !== undefined) duplicados.push({ fila: r.fila, id: r.id, de: previa });
    else { visto.set(r.id, r.fila); unicos.push(r); }
  }
  return { unicos, duplicados };
}

/** Réplicas textuales: mismo autor y mismo texto con IDs distintos. Se informan, no se eliminan. */
export function replicasTextuales(filas: { fila: number; autor: string; texto: string }[]): number[][] {
  const g = new Map<string, number[]>();
  for (const r of filas) {
    const k = `${r.autor}|${limpiar(r.texto).toLowerCase()}`;
    if (!r.autor || limpiar(r.texto).length < 40) continue;
    g.set(k, [...(g.get(k) ?? []), r.fila]);
  }
  return [...g.values()].filter((v) => v.length > 1);
}

export function inferirTemas(texto: string, temaExcel = ''): TemaId[] {
  const out = new Set<TemaId>();
  for (const parte of temaExcel.split(';')) {
    const limpio = parte.replace(/\(contexto\)/i, '').trim();
    const id = EXCEL_TEMA[limpio];
    if (id) out.add(id);
  }
  if (!out.size || /No identificable/i.test(temaExcel)) {
    for (const [id, re] of TEMA_REGLAS) if (re.test(texto)) out.add(id);
  }
  return [...out];
}

export function leerRevision(tsv: string): Map<string, Revision> {
  const [head, ...rows] = tsv.split(/\r?\n/).filter(Boolean).map((l) => l.split('\t'));
  const out = new Map<string, Revision>();
  for (const r of rows) {
    const o = Object.fromEntries(head.map((h, i) => [h, r[i] ?? '']));
    const sf = o.sf
      ? (Object.fromEntries(o.sf.split(';').map((p) => p.split(':'))) as Partial<Record<FiguraId, Ss>>)
      : undefined;
    out.set(o.id, {
      id: o.id, fila: Number(o.fila), sg: o.sg as Sg, obj: o.obj as Obj,
      ss: (o.ss || undefined) as Ss | undefined, sf, origen: o.origen as Origen, nota: o.nota,
      ...(o.flag ? { flag: o.flag as Flag } : {}),
    });
  }
  return out;
}

/** Decisión de pertinencia por ID. Las filas repetidas de un ID (duplicados) no tienen decisión propia. */
export function leerPertinencia(tsv: string): Map<string, Pertinencia> {
  const [head, ...rows] = tsv.split(/\r?\n/).filter(Boolean).map((l) => l.split('\t'));
  const out = new Map<string, Pertinencia>();
  for (const r of rows) {
    const o = Object.fromEntries(head.map((h, i) => [h, r[i] ?? '']));
    if (o.via === 'duplicado') continue;
    out.set(o.id, { id: o.id, fila: Number(o.fila), primera: o.primera_auditoria, decision: o.decision as 'incluir' | 'excluir', motivo: o.motivo, via: o.via });
  }
  return out;
}

export function estadoInicial(x: FilaFuente): EstadoAuditoria {
  const e = x.estado_pertinencia.trim().toLowerCase();
  if (e.startsWith('inclu')) return 'incluido';
  if (e.startsWith('excl')) return 'excluido';
  if (e.startsWith('dupl')) return 'duplicado';
  if (e.startsWith('revis')) return 'revisar';
  return 'nuevo';
}

export function estadoFinal(x: FilaFuente, per: Map<string, Pertinencia>): EstadoAuditoria {
  const d = per.get(x.id);
  if (!d) return estadoInicial(x);
  return d.decision === 'incluir' ? 'incluido' : 'excluido';
}

/** Filas repetidas de un mismo ID: se conserva la primera. */
export function filasRepetidas(src: FilaFuente[]): Set<number> {
  const visto = new Set<string>();
  const rep = new Set<number>();
  for (const x of [...src].sort((a, b) => Number(a.fila_csv) - Number(b.fila_csv))) {
    if (visto.has(x.id)) rep.add(Number(x.fila_csv));
    else visto.add(x.id);
  }
  return rep;
}

export function construirAuditoria(src: FilaFuente[], per: Map<string, Pertinencia>): FilaAuditoria[] {
  const rep = filasRepetidas(src);
  return src.map((x) => {
    const fila = Number(x.fila_csv);
    const d = per.get(x.id);
    const repetida = rep.has(fila);
    const inicial: EstadoAuditoria = repetida ? 'duplicado' : estadoInicial(x);
    const final: EstadoAuditoria = repetida ? 'duplicado' : estadoFinal(x, per);
    const cambio = repetida || inicial === final ? (inicial === 'nuevo' ? 'nueva' : 'ninguno') : inicial === 'nuevo' ? 'nueva' : final === 'incluido' ? 'reincluido' : 'excluido_en_revision';
    return {
      fila,
      id: x.id,
      fecha: x.fecha.slice(0, 10),
      plataforma: normalizarPlataforma(x.plataforma),
      tipo: normalizarFormato(x.tipo),
      inicial,
      final,
      cambio: inicial === 'nuevo' && !repetida ? 'nueva' : cambio,
      motivo: limpiar(repetida ? 'ID repetido: se cuenta una sola vez' : d?.motivo ?? x.motivo),
    } as FilaAuditoria;
  });
}

export function construirRegistros(src: FilaFuente[], per: Map<string, Pertinencia>, rev: Map<string, Revision>): Registro[] {
  const out: Registro[] = [];
  const rep = filasRepetidas(src);
  for (const x of src) {
    const fila = Number(x.fila_csv);
    if (rep.has(fila) || estadoFinal(x, per) !== 'incluido') continue;
    const r = rev.get(x.id);
    if (!r) throw new Error(`Falta la revisión de la fila ${fila}`);
    const hilo0 = figurasDeCampo(x.figuras_en_contexto);
    const propia = esCuentaPropiaSteven(x.autor, x.plataforma) || x.publicacion_propia_steven.trim() === 'Sí';
    const pr = propia ? undefined : figuraPropia(x.autor);
    const textoCompleto = `${x.titulo_original} ${x.texto_original}`;
    // Un hilo es «de Steven» cuando lo publica su cuenta o cuelga de su entrevista/video.
    const esHilo = hilo0.includes('steven') || esHiloDeSteven(x.url_fuente, x.contexto_hilo_original);
    const hiloDe: FiguraId[] = esHilo ? ['steven'] : [];
    const dm = detectarMenciones(textoCompleto, { hiloDe, autor: propia ? '' : x.autor, url: x.url_fuente })
      .filter((m) => !(propia && m.figura === 'steven') && m.figura !== pr)
      .map((m) => m.figura);
    out.push({
      f: fila,
      id: x.id,
      d: x.fecha.slice(0, 10),
      p: normalizarPlataforma(x.plataforma),
      t: normalizarFormato(x.tipo),
      a: pr ? FIGURA_NOMBRE[pr] : autorPublico(x.autor, propia),
      own: propia,
      ...(pr ? { pr } : {}),
      dm: FIGURAS_ORDEN.filter((f) => dm.includes(f)),
      hilo: FIGURAS_ORDEN.filter((f) => hilo0.includes(f) || hiloDe.includes(f)),
      sg: r.sg,
      obj: r.obj,
      ...(r.ss ? { ss: r.ss } : {}),
      ...(r.sf ? { sf: r.sf } : {}),
      temas: inferirTemas(limpiar(textoCompleto), x.tema_sugerido),
      b24: normalizarSentimientoB24(x.sentimiento_brand24),
      origen: r.origen,
      ...(r.flag ? { fl: r.flag } : {}),
    });
  }
  return out;
}
