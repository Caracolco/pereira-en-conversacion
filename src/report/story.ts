import registrosJson from '../data/registros.json';
import evidenciasJson from '../data/evidencias.json';
import resumenJson from '../data/resumen.json';
import { PERIODO, TEMAS_CIUDAD, TEMA_LABEL } from '../lib/config';
import { fmt } from '../lib/format';
import type { Evidencia, FiguraId, Plataforma, Registro, TemaId } from '../lib/types';

export const REGISTROS = registrosJson as unknown as Registro[];
export const EVIDENCIAS = evidenciasJson as unknown as Evidencia[];
export const RESUMEN = resumenJson;

export const pct = (n: number, d: number) => (d ? (n / d) * 100 : 0);
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
/** '2026-11-09' → '9 de noviembre'. */
export const diaLargo = (d: string) => `${Number(d.slice(8, 10))} de ${MESES[Number(d.slice(5, 7)) - 1]}`;

const mondayOf = (d: string) => {
  const t = new Date(`${d}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7));
  return t.toISOString().slice(0, 10);
};

/** Publicaciones de las cuentas de Steven o de otra figura: no cuentan como «lo que dice la gente». */
export const esPropia = (r: Registro) => r.own || !!r.pr;
/** Mención directa de una figura hecha por otras personas (no por sus propias cuentas). */
export const mencionDe = (r: Registro, id: FiguraId) => r.dm.includes(id) && !r.own && r.pr !== id;
/** Publicación en las cuentas de Steven o comentario en una de ellas. */
export const enCanalesDeSteven = (r: Registro) => r.own || r.hilo.includes('steven');

export interface Opinion {
  key: 'fav' | 'crit' | 'info' | 'mixta';
  n: number;
  label: string;
  frase: string;
  color: string;
}

export interface Story {
  period: { from: string; to: string };
  total: number;
  months: { month: string; total: number; steven: number }[];
  weekly: { week: string; total: number }[];
  peaks: { week: string; total: number }[];
  peaksShare: number;
  tiktokShare: number;
  canalesShare: number;
  steven: { own: number; third: number; total: number; opiniones: Opinion[]; platforms: { p: Plataforma; n: number }[] };
  figures: { id: FiguraId; nombre: string; n: number }[];
  topics: { id: TemaId; label: string; n: number; frase: string }[];
  terceros: number;
  cityN: number;
  cityShare: number;
  eleN: number;
  voces: Evidencia[];
  hallazgos: { cifra: string; title: string; text: string }[];
}

const NOMBRES: Record<FiguraId, string> = {
  steven: 'Steven Cárdenas',
  toro: 'Cristian Toro',
  valencia: 'Juan Carlos Valencia',
  trejos: 'Jorge Mario Trejos',
  grisales: 'Paola Andrea Grisales',
  merheg: 'Habib Merheg',
};

/** Lo que se dice de cada asunto, en una frase. */
const TEMA_DICE: Partial<Record<TemaId, string>> = {
  rec: 'Reclaman ayudas, vivienda y demoliciones, y preguntan por el Fondo Milagro.',
  ges: 'Piden cuentas sobre los seguros, los recursos públicos y quién responde por la reconstrucción.',
  eco: 'Hablan del empleo, del predial y de los negocios golpeados por el terremoto.',
  mov: 'Mencionan el aeropuerto, las vías y la movilidad de la ciudad.',
  sal: 'Hablan de hospitales, colegios y universidades.',
  srv: 'Hablan de agua, energía y aseo.',
};

export function buildStory(registros: Registro[] = REGISTROS, evidencias: Evidencia[] = EVIDENCIAS): Story {
  const total = registros.length;

  const monthMap = new Map<string, { total: number; steven: number }>();
  const weekMap = new Map<string, number>();
  for (const r of registros) {
    const m = monthMap.get(r.d.slice(0, 7)) ?? { total: 0, steven: 0 };
    m.total++;
    if (r.own || r.dm.includes('steven')) m.steven++;
    monthMap.set(r.d.slice(0, 7), m);
    const w = mondayOf(r.d);
    weekMap.set(w, (weekMap.get(w) ?? 0) + 1);
  }
  const months = [...monthMap.entries()].sort().map(([month, v]) => ({ month, ...v }));
  const weekly = [...weekMap.entries()].sort().map(([week, n]) => ({ week, total: n }));
  const peaks = [...weekly].sort((a, b) => b.total - a.total).slice(0, 2).sort((a, b) => a.week.localeCompare(b.week));
  const peaksShare = pct(peaks.reduce((a, p) => a + p.total, 0), total);

  const platformMap = new Map<Plataforma, number>();
  for (const r of registros) platformMap.set(r.p, (platformMap.get(r.p) ?? 0) + 1);
  const tiktokShare = pct(platformMap.get('TikTok') ?? 0, total);
  const canalesShare = pct(registros.filter(enCanalesDeSteven).length, total);

  // Steven: publicaciones propias, menciones de terceros y opinión dirigida a él.
  const own = registros.filter((r) => r.own);
  const third = registros.filter((r) => mencionDe(r, 'steven'));
  const ss = { p: 0, n: 0, u: 0, m: 0, d: 0 };
  for (const r of third) ss[r.ss ?? 'd']++;
  const opiniones: Opinion[] = [
    { key: 'fav', n: ss.p, label: 'Favorables', frase: 'Elogian su labor por la ciudad desde el terremoto.', color: '#2E6BB0' },
    { key: 'crit', n: ss.n, label: 'Críticas', frase: 'Lo critican por callar ante el Gobierno nacional o por hacer campaña con la tragedia.', color: '#C8102E' },
    { key: 'info', n: ss.u, label: 'Sin opinión sobre él', frase: 'Preguntas, noticias y reclamos que lo nombran sin valorarlo.', color: '#B8C2D0' },
    { key: 'mixta', n: ss.m + ss.d, label: 'Mixtas o poco claras', frase: 'Mezclan elogio y reparo, o no permiten saber qué piensa quien escribe.', color: '#13315C' },
  ];
  const thirdPlatform = new Map<Plataforma, number>();
  for (const r of third) thirdPlatform.set(r.p, (thirdPlatform.get(r.p) ?? 0) + 1);

  const ids = Object.keys(NOMBRES) as FiguraId[];
  const figures = ids.map((id) => ({ id, nombre: NOMBRES[id], n: registros.filter((r) => mencionDe(r, id)).length })).sort((a, b) => b.n - a.n);

  // Asuntos: lo que dicen las demás personas, no las cuentas de las figuras.
  const terceros = registros.filter((r) => !esPropia(r));
  const temaCount = new Map<TemaId, number>();
  for (const r of terceros) for (const t of r.temas) temaCount.set(t, (temaCount.get(t) ?? 0) + 1);
  const topics = TEMAS_CIUDAD.map((id) => ({ id, label: TEMA_LABEL[id], n: temaCount.get(id) ?? 0, frase: TEMA_DICE[id] ?? '' }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 4);
  const cityN = terceros.filter((r) => r.temas.some((t) => TEMAS_CIUDAD.includes(t))).length;
  const cityShare = pct(cityN, terceros.length);
  const eleN = temaCount.get('ele') ?? 0;

  const voces = evidencias;
  const otros = figures.filter((f) => f.id !== 'steven');
  const peakNames = peaks.map((p) => diaLargo(p.week));

  const hallazgos = [
    {
      cifra: fmt(own.length + third.length),
      title: 'Steven Cárdenas es la figura más visible de la muestra',
      text: `${fmt(own.length)} publicaciones son de sus cuentas y ${fmt(third.length)} son de otras personas que lo nombran. ${otros[0].nombre} es el siguiente, con ${fmt(otros[0].n)} menciones; la búsqueda partió del nombre de Steven.`,
    },
    {
      cifra: `${Math.round(peaksShare)} %`,
      title: 'La conversación se concentra en dos semanas',
      text: `Las semanas del ${peakNames[0]} y del ${peakNames[1]} reúnen ${Math.round(peaksShare)} % de las ${fmt(total)} publicaciones.`,
    },
    {
      cifra: `${Math.round(cityShare)} %`,
      title: `${topics[0].label} encabeza los problemas de ciudad`,
      text: `${Math.round(cityShare)} % de lo que dicen las demás personas toca algún problema de la ciudad. ${topics[0].label} suma ${fmt(topics[0].n)} publicaciones, seguida de ${topics[1].label.toLowerCase()} (${fmt(topics[1].n)}).`,
    },
    {
      cifra: `${fmt(ss.p)} y ${fmt(ss.n)}`,
      title: 'Quienes mencionan a Steven lo elogian más de lo que lo critican',
      text: `${fmt(ss.p)} menciones son favorables y ${fmt(ss.n)} críticas; ${fmt(ss.u)} no opinan sobre él. Las críticas giran en torno a su silencio ante el Gobierno nacional y a hacer campaña con la tragedia.`,
    },
    {
      cifra: `${Math.round(canalesShare)} %`,
      title: 'La muestra refleja sobre todo a la audiencia de Steven',
      text: `${Math.round(canalesShare)} % de lo recopilado está en sus cuentas o en los comentarios a sus publicaciones. No mide a toda la ciudad ni la intención de voto.`,
    },
  ];

  return {
    period: { from: PERIODO.desde, to: PERIODO.hasta },
    total,
    months,
    weekly,
    peaks,
    peaksShare,
    tiktokShare,
    canalesShare,
    steven: {
      own: own.length,
      third: third.length,
      total: own.length + third.length,
      opiniones,
      platforms: [...thirdPlatform.entries()].map(([p, n]) => ({ p, n })).sort((a, b) => b.n - a.n),
    },
    figures,
    topics,
    terceros: terceros.length,
    cityN,
    cityShare,
    eleN,
    voces,
    hallazgos,
  };
}
