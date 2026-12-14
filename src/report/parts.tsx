import { motion } from 'motion/react';
import { fmt } from '../lib/format';
import { pct } from './story';
import { EASE, PlatformIcon, SourceLink } from './ui';
import { SG_COLOR } from '../lib/config';
import type { Evidencia } from '../lib/types';
import { fmtDate } from '../lib/format';

export interface BarRow {
  key: string;
  label: string;
  value: number;
  color?: string;
  note?: string;
}

/** Barras horizontales con etiqueta y cifra; la barra crece al entrar la pantalla. */
export function HBars({ rows, max, total, unit = '', delay = 0.2, noteClass = 'short-hide' }: { rows: BarRow[]; max?: number; total?: number; unit?: string; delay?: number; noteClass?: string }) {
  const top = max ?? Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-3 [@media(max-height:820px)]:space-y-2">
      {rows.map((r, i) => (
        <li key={r.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-1.5">
          <span className="text-[14.5px] leading-snug text-ink">{r.label}</span>
          <span className="figure-num text-[22px] text-navy-900">
            {fmt(r.value)}
            {unit}
            {total ? <span className="ml-2 font-sans text-[12.5px] font-medium text-ink-faint">{Math.round(pct(r.value, total))} %</span> : null}
          </span>
          <div className="col-span-2 h-[7px] overflow-hidden rounded-full bg-navy-50">
            <motion.div
              className="h-full rounded-full"
              style={{ background: r.color ?? '#13315C' }}
              initial={{ width: 0 }}
              animate={{ width: `${(r.value / top) * 100}%` }}
              transition={{ duration: 0.8, ease: EASE, delay: delay + i * 0.07 }}
            />
          </div>
          {r.note && <p className={`${noteClass} col-span-2 -mt-0.5 text-[12.5px] leading-snug text-ink-faint`}>{r.note}</p>}
        </li>
      ))}
    </ul>
  );
}

export interface StackPart {
  key: string;
  label: string;
  n: number;
  color: string;
}

/** Barra apilada con su leyenda y cifras. */
export function StackBar({ title, parts, delay = 0.2, caption }: { title?: string; parts: StackPart[]; delay?: number; caption?: string }) {
  const total = parts.reduce((a, p) => a + p.n, 0);
  return (
    <figure>
      {title && <p className="mb-2 text-[13px] font-semibold text-navy-900">{title}</p>}
      <div className="flex h-5 w-full gap-[2px] overflow-hidden rounded-full" role="img" aria-label={`${title ?? ''}: ${parts.map((p) => `${p.label} ${p.n}`).join(', ')}`}>
        {parts
          .filter((p) => p.n > 0)
          .map((p, i) => (
            <motion.div
              key={p.key}
              style={{ background: p.color }}
              initial={{ width: 0 }}
              animate={{ width: `${pct(p.n, total)}%` }}
              transition={{ duration: 0.8, ease: EASE, delay: delay + i * 0.08 }}
              title={`${p.label}: ${fmt(p.n)}`}
            />
          ))}
      </div>
      <ul className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-ink-muted">
        {parts.map((p) => (
          <li key={p.key} className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: p.color }} />
            {p.label} <b className="font-semibold text-ink">{fmt(p.n)}</b>
          </li>
        ))}
      </ul>
      {caption && <figcaption className="mt-1.5 text-[12.5px] text-ink-faint">{caption}</figcaption>}
    </figure>
  );
}

/** Comentario real como evidencia: texto literal, fecha, plataforma, contexto y enlace. */
export function EvidenceCard({ e, onOpen }: { e: Evidencia; onOpen?: () => void }) {
  return (
    <article className="flex h-full flex-col rounded-xl border border-line bg-white p-4 shadow-card">
      <div className="flex items-start justify-between gap-2">
        <p className="inline-flex items-start gap-2 text-[12.5px] font-semibold leading-snug text-navy-800">
          <span className="mt-[5px] h-2 w-2 shrink-0 rounded-full" style={{ background: SG_COLOR[e.sg] }} aria-hidden />
          {e.etiqueta}
        </p>
        <span className="inline-flex shrink-0 items-center gap-1.5 text-[12px] text-ink-faint">
          <PlatformIcon p={e.plataforma} size={13} /> {e.plataforma}
        </span>
      </div>
      <blockquote className="mt-2.5 flex-1 text-[14.5px] leading-snug text-ink">
        <p className={onOpen ? 'line-clamp-4 xl:line-clamp-5' : ''}>«{e.texto}»</p>
      </blockquote>
      <div className="mt-3 border-t border-line pt-2.5 text-[12px] text-ink-faint">
        <p>
          {e.autor} · {fmtDate(e.fecha)}
        </p>
        <div className="mt-1.5 flex items-center justify-between gap-2">
          {onOpen && (
            <button type="button" onClick={onOpen} className="font-semibold text-navy-700 hover:text-accent">
              Ver contexto
            </button>
          )}
          <SourceLink href={e.url} />
        </div>
      </div>
    </article>
  );
}
