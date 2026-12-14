import registrosJson from '../data/registros.json';
import evidenciasJson from '../data/evidencias.json';
import resumenJson from '../data/resumen.json';
import { PERIODO, TEMAS_CIUDAD, TEMA_FRASE, PRIMERA_AUDITORIA } from '../lib/config';
import type { Evidencia, FiguraId, Obj, Plataforma, Registro, Sg, Ss, TemaId } from '../lib/types';

export const REGISTROS = registrosJson as unknown as Registro[];
export const EVIDENCIAS = evidenciasJson as unknown as Evidencia[];
export const RESUMEN = resumenJson;

export const pct = (n: number, d: number) => (d ? (n / d) * 100 : 0);
const count = <T,>(list: T[], key: (x: T) => string) => {
  const m = new Map<string, number>();
  for (const x of list) m.set(key(x), (m.get(key(x)) ?? 0) + 1);
  return m;
};
const mondayOf = (d: string) => {
  const t = new Date(`${d}T12:00:00Z`);
  const wd = (t.getUTCDay() + 6) % 7;
  t.setUTCDate(t.getUTCDate() - wd);
  return t.toISOString().slice(0, 10);
};

/** Registros de Steven: sus publicaciones o menciones directas de terceros. */
export const esSteven = (r: Registro) => r.own || r.dm.includes('steven');
export const esTercero = (r: Registro) => !r.own && r.dm.includes('steven');

export interface Story {
  period: { from: string; to: string };
  total: number;
  months: { month: string; total: number; steven: number }[];
  weekly: { week: string; total: number; steven: number }[];
  peakMonth: { month: string; total: number; share: number };
  peakWeek: { week: string; total: number };
  platforms: { p: Plataforma; n: number }[];
  formats: { f: string; n: number }[];
  comentarios: number;
  hiloToro: number;
  steven: {
    total: number;
    own: number;
    third: number;
    ownByPlatform: { p: Plataforma; n: number }[];
    ownTone: Record<'N' | 'M' | 'U' | 'P', number>;
    ownObjA: number;
    contexts: { id: string; label: string; n: number }[];
    ss: Record<Ss, number>;
    ssExcel: Record<string, number>;
    ssB24: Record<string, number>;
    veeduria: number;
    firstAuditThird: number;
    variants: number;
  };
  figures: { id: FiguraId; direct: number; medios: number; usuarios: number }[];
  topics: { id: TemaId; n: number; share: number }[];
  cityN: number;
  eleN: number;
  noTopic: number;
  critics: { obj: Obj; n: number }[];
  critGroups: { electoral: number; ciudad: number; otros: number; steven: number };
  negativeN: number;
  sentiment: { revision: Record<Sg, number>; brand24: Record<string, number> };
  audit: typeof PRIMERA_AUDITORIA & { reincluidos: number; excluidosRevision: number; finales: number; busquedaAjena: number; sinVinculo: number; homonimoDeportivo: number };
  evidencias: Evidencia[];
  /** Conclusiones numeradas, redactadas a partir de las cifras anteriores. */
  conclusions: { title: string; text: string }[];
}

export function buildStory(registros: Registro[] = REGISTROS): Story {
  const total = registros.length;
  const months = [...count(registros, (r) => r.d.slice(0, 7)).entries()].sort().map(([month, n]) => ({
    month,
    total: n,
    steven: registros.filter((r) => r.d.startsWith(month) && esSteven(r)).length,
  }));
  const weeks = new Map<string, { total: number; steven: number }>();
  for (const r of registros) {
    const w = mondayOf(r.d);
    const e = weeks.get(w) ?? { total: 0, steven: 0 };
    e.total++;
    if (esSteven(r)) e.steven++;
    weeks.set(w, e);
  }
  const weekly = [...weeks.entries()].sort().map(([week, v]) => ({ week, ...v }));
  const peakMonthRaw = months.reduce((a, b) => (b.total > a.total ? b : a));
  const peakWeekRaw = weekly.reduce((a, b) => (b.total > a.total ? b : a));
  const platforms = [...count(registros, (r) => r.p).entries()].map(([p, n]) => ({ p: p as Plataforma, n })).sort((a, b) => b.n - a.n);
  const formats = [...count(registros, (r) => r.t).entries()].map(([f, n]) => ({ f, n })).sort((a, b) => b.n - a.n);

  const own = registros.filter((r) => r.own);
  const third = registros.filter(esTercero);
  const ownTone = { N: 0, M: 0, U: 0, P: 0 } as Record<'N' | 'M' | 'U' | 'P', number>;
  for (const r of own) ownTone[(r.sg === 'D' ? 'U' : r.sg) as 'N' | 'M' | 'U' | 'P']++;
  const ss = { p: 0, n: 0, u: 0, m: 0, d: 0 } as Record<Ss, number>;
  for (const r of third) ss[r.ss ?? 'd']++;
  const veeduria = registros.filter((r) => r.fl === 'veeduria').length;
  const contexts = [
    { id: 'propias', label: 'Sus propias publicaciones', n: own.length },
    { id: 'veeduria', label: 'Queja de una veeduría sobre una entrega de equipos (alegación)', n: third.filter((r) => r.fl === 'veeduria').length },
    { id: 'persona', label: 'Opiniones sobre él como persona o aspirante', n: third.filter((r) => r.fl !== 'veeduria' && r.obj === 'S').length },
    { id: 'debate', label: 'Reclamos y debate sobre la reconstrucción que le escriben a él', n: third.filter((r) => r.fl !== 'veeduria' && ['A', 'G', 'C'].includes(r.obj)).length },
    { id: 'notas', label: 'Entrevistas y notas que lo citan', n: third.filter((r) => r.fl !== 'veeduria' && ['I', 'X', 'E', 'F', 'H'].includes(r.obj)).length },
  ];

  const figIds: FiguraId[] = ['steven', 'toro', 'valencia', 'trejos', 'grisales', 'merheg'];
  const figures = figIds.map((id) => {
    const list = registros.filter((r) => r.dm.includes(id) && !(id === 'steven' && r.own));
    // Medios y cuentas institucionales: autor público o artículo web; el resto son usuarios.
    const medios = list.filter((r) => r.a !== null || r.t === 'Artículo').length;
    return { id, direct: list.length, medios, usuarios: list.length - medios };
  });

  const temaCount = new Map<TemaId, number>();
  for (const r of registros) for (const t of r.temas) temaCount.set(t, (temaCount.get(t) ?? 0) + 1);
  const topics = [...TEMAS_CIUDAD, 'ele' as TemaId]
    .map((id) => ({ id, n: temaCount.get(id) ?? 0, share: pct(temaCount.get(id) ?? 0, total) }))
    .sort((a, b) => b.n - a.n);
  const cityN = registros.filter((r) => r.temas.some((t) => TEMAS_CIUDAD.includes(t))).length;
  const eleN = registros.filter((r) => r.temas.includes('ele')).length;
  const noTopic = registros.filter((r) => !r.temas.length).length;

  const negatives = registros.filter((r) => r.sg === 'N');
  const critics = [...count(negatives, (r) => r.obj).entries()].map(([obj, n]) => ({ obj: obj as Obj, n })).sort((a, b) => b.n - a.n);

  const sumObj = (objs: Obj[]) => negatives.filter((r) => objs.includes(r.obj)).length;
  const critGroups = { electoral: sumObj(['S', 'F', 'H', 'E']), ciudad: sumObj(['A', 'G', 'C']), otros: sumObj(['I', 'X']), steven: sumObj(['S']) };

  const revision = { P: 0, N: 0, U: 0, M: 0, D: 0 } as Record<Sg, number>;
  const brand24: Record<string, number> = { positivo: 0, negativo: 0, neutral: 0, vacio: 0 };
  for (const r of registros) {
    revision[r.sg]++;
    brand24[r.b24]++;
  }

  const hiloToro = registros.filter((r) => r.hilo.includes('toro') && !r.dm.includes('toro')).length;

  const st = {
    total: own.length + third.length,
    own: own.length,
    third: third.length,
    ownByPlatform: [...count(own, (r) => r.p).entries()].map(([p, n]) => ({ p: p as Plataforma, n })).sort((a, b) => b.n - a.n),
    ownTone,
    ownObjA: own.filter((r) => r.obj === 'A' && (r.sg === 'N' || r.sg === 'M')).length,
    contexts,
    ss,
    ssExcel: RESUMEN.comparacionSteven.excel as Record<string, number>,
    ssB24: RESUMEN.comparacionSteven.brand24 as Record<string, number>,
    veeduria,
    firstAuditThird: PRIMERA_AUDITORIA.terceros,
    variants: third.filter((r) => RESUMEN.diferenciasAtribucion.some((d) => d.fila === r.f && d.revision.includes('steven'))).length,
  };

  const audit = {
    ...PRIMERA_AUDITORIA,
    reincluidos: RESUMEN.revision.reincluidos,
    excluidosRevision: RESUMEN.revision.excluidos,
    finales: RESUMEN.revision.finales,
    busquedaAjena: RESUMEN.exclusiones.busquedaAjena,
    sinVinculo: RESUMEN.exclusiones.sinVinculo,
    homonimoDeportivo: RESUMEN.exclusiones.homonimoDeportivo,
  };

  const f = (id: FiguraId) => figures.find((x) => x.id === id)!;
  const [t1, t2] = topics.filter((t) => t.id !== 'ele');
  const top3 = RESUMEN.terminos.slice(0, 3).map((t) => t.label.toLowerCase()).join(', ');
  const conclusions = [
    {
      title: `${TEMA_FRASE[t1.id].replace(/^./, (c) => c.toUpperCase())} y ${TEMA_FRASE[t2.id]} son los asuntos públicos que más se repiten`,
      text: `${t1.n} y ${t2.n} de ${total} registros respectivamente; en conjunto, ${Math.round(pct(cityN, total))} % de la muestra toca algún problema de ciudad y no solo candidaturas. Se superponen: un registro puede tener varios asuntos.`,
    },
    {
      title: 'Steven es la figura más visible de la muestra, pero la búsqueda no es neutral',
      text: `Aparece en ${st.total} registros: ${st.own} publicaciones suyas y ${st.third} menciones directas de terceros. Toro suma ${f('toro').direct}, Valencia ${f('valencia').direct} y Trejos ${f('trejos').direct}; Grisales y Merheg, ninguna. La búsqueda se centró en Steven, así que la diferencia mide cobertura, no popularidad.`,
    },
    {
      title: 'La valoración dirigida a él es más crítica de lo que mostraba la clasificación automática',
      text: `De ${st.third} menciones de terceros, ${ss.n} son críticas, ${ss.p} favorables, ${ss.m} mixtas y ${ss.u} informativas o sin valoración. Varias lo reprochan por no criticar también al Gobierno nacional o por hacer campaña con la tragedia; los elogios destacan su trabajo con damnificados.`,
    },
    {
      title: 'La queja de una veeduría es una alegación, no un hecho probado',
      text: `${veeduria} registros replican o comentan la queja de una veeduría por una entrega de equipos en Risaralda. Los textos la presentan como una solicitud de aclaración; ninguno establece una irregularidad.`,
    },
    {
      title: 'Lo negativo es sobre todo electoral; el reclamo de gestión es menor pero concreto',
      text: `De ${negatives.length} registros negativos, ${critGroups.electoral} (${Math.round(pct(critGroups.electoral, negatives.length))} %) se dirigen a aspirantes o al debate electoral y ${critGroups.ciudad} a la Alcaldía, el Gobierno o problemas de la ciudad. En esos reclamos pesan ${top3}.`,
    },
  ];

  return {
    period: { from: PERIODO.desde, to: PERIODO.hasta },
    total,
    months,
    weekly,
    peakMonth: { month: peakMonthRaw.month, total: peakMonthRaw.total, share: pct(peakMonthRaw.total, total) },
    peakWeek: { week: peakWeekRaw.week, total: peakWeekRaw.total },
    platforms,
    formats,
    comentarios: registros.filter((r) => r.t === 'Comentario').length,
    hiloToro,
    steven: st,
    figures,
    topics,
    cityN,
    eleN,
    noTopic,
    critics,
    critGroups,
    negativeN: negatives.length,
    sentiment: { revision, brand24 },
    audit,
    evidencias: EVIDENCIAS,
    conclusions,
  };
}
