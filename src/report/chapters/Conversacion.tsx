import { useState } from 'react';
import { motion } from 'motion/react';
import { fmt, fmtDay, fmtPct } from '../../lib/format';
import type { Plataforma } from '../../lib/types';
import { pct, type Story } from '../story';
import { Legend, monthLong, niceTicks, useWidth } from '../chart';
import { EASE, PlatformIcon, Reveal, Slide, Stat, Takeaway } from '../ui';

const PAD = { l: 40, r: 12, t: 16, b: 28 };

function WeeklyChart({ s }: { s: Story }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const H = Math.round(Math.min(380, Math.max(200, (typeof window === 'undefined' ? 800 : window.innerHeight) * 0.4)));
  const data = s.weekly;
  const top = niceTicks(Math.max(...data.map((d) => d.total))).slice(-1)[0];
  const ticks = niceTicks(top);
  const w = Math.max(0, width - PAD.l - PAD.r);
  const h = H - PAD.t - PAD.b;
  const x = (i: number) => PAD.l + (data.length > 1 ? (i / (data.length - 1)) * w : 0);
  const y = (v: number) => PAD.t + h - (v / top) * h;
  const line = (k: 'total' | 'steven') => data.map((d, i) => `${i ? 'L' : 'M'}${x(i)},${y(d[k])}`).join('');
  const area = `${line('total')}L${x(data.length - 1)},${y(0)}L${x(0)},${y(0)}Z`;
  const peakIdx = data.findIndex((d) => d.week === s.peakWeek.week);
  const monthTicks = data
    .map((d, i) => ({ i, m: d.week.slice(0, 7) }))
    .filter((t, k, arr) => k === 0 || t.m !== arr[k - 1].m)
    .filter((t, k, arr) => !arr[k + 1] || x(arr[k + 1].i) - x(t.i) > 30);
  const hv = hover !== null ? data[hover] : null;

  return (
    <div ref={ref} className="relative w-full">
      {width > 0 && (
        <svg
          width={width}
          height={H}
          role="img"
          aria-label={`Registros por semana. Pico en la semana del ${fmtDay(s.peakWeek.week)} con ${fmt(s.peakWeek.total)}.`}
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const i = Math.round(((e.clientX - r.left - PAD.l) / w) * (data.length - 1));
            setHover(i >= 0 && i < data.length ? i : null);
          }}
          onPointerLeave={() => setHover(null)}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.l} x2={width - PAD.r} y1={y(t)} y2={y(t)} stroke="#E9EDF3" />
              <text x={PAD.l - 8} y={y(t) + 4} textAnchor="end" className="fill-ink-faint text-[11px]">
                {fmt(t)}
              </text>
            </g>
          ))}
          {monthTicks.map((t) => (
            <text key={t.m} x={x(t.i)} y={H - 8} textAnchor="start" className="fill-ink-faint text-[11px]">
              {monthLong(t.m).slice(0, 3)}
            </text>
          ))}
          <motion.path d={area} fill="#E6ECF5" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 0.3 }} />
          <motion.path d={line('total')} fill="none" stroke="#13315C" strokeWidth={2} initial={{ pathLength: 0 } as never} animate={{ pathLength: 1 } as never} transition={{ duration: 1.2, ease: EASE, delay: 0.2 }} />
          <motion.path d={line('steven')} fill="none" stroke="#C8102E" strokeWidth={2} initial={{ pathLength: 0 } as never} animate={{ pathLength: 1 } as never} transition={{ duration: 1.2, ease: EASE, delay: 0.4 }} />
          {peakIdx >= 0 && (
            <g>
              <line x1={x(peakIdx)} x2={x(peakIdx)} y1={y(data[peakIdx].total)} y2={y(0)} stroke="#0B1F3A" strokeDasharray="3 3" />
              <circle cx={x(peakIdx)} cy={y(data[peakIdx].total)} r={4.5} fill="#0B1F3A" stroke="#fff" strokeWidth={2} />
            </g>
          )}
          {hv && hover !== null && (
            <g pointerEvents="none">
              <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={y(0)} stroke="#5B6678" strokeWidth={1} />
              <circle cx={x(hover)} cy={y(hv.total)} r={4} fill="#13315C" stroke="#fff" strokeWidth={2} />
              <circle cx={x(hover)} cy={y(hv.steven)} r={4} fill="#C8102E" stroke="#fff" strokeWidth={2} />
            </g>
          )}
        </svg>
      )}
      {hv && hover !== null && (
        <div className="pointer-events-none absolute top-0 z-10 rounded-lg border border-line bg-white px-3 py-2 text-[12.5px] shadow-lg" style={{ left: Math.min(Math.max(x(hover) - 80, 0), width - 170) }}>
          <p className="font-semibold text-navy-900">Semana del {fmtDay(hv.week)}</p>
          <p className="text-ink-muted">
            <b className="text-ink">{fmt(hv.total)}</b> registros, <b className="text-ink">{fmt(hv.steven)}</b> de Steven
          </p>
        </div>
      )}
    </div>
  );
}

const PLATFORM_FILL: Record<Plataforma, string> = { Facebook: '#0B1F3A', X: '#2F5B94', TikTok: '#9DB3D1', 'Audio y video': '#C3D0E3', 'Sitios web': '#DCE4F0', Instagram: '#EEF2F8' };

function Platforms({ s }: { s: Story }) {
  return (
    <div>
      <p className="mb-2 text-[13px] font-semibold text-navy-900">Plataformas</p>
      <div className="flex h-3 w-full gap-[2px] overflow-hidden rounded-full">
        {s.platforms.map((p, i) => (
          <motion.div key={p.p} style={{ background: PLATFORM_FILL[p.p] }} initial={{ width: 0 }} animate={{ width: `${pct(p.n, s.total)}%` }} transition={{ duration: 0.8, ease: EASE, delay: 0.3 + i * 0.08 }} title={`${p.p}: ${fmt(p.n)}`} />
        ))}
      </div>
      <ul className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1 text-[13px] text-ink-muted">
        {s.platforms.map((p) => (
          <li key={p.p} className="inline-flex items-center gap-1.5">
            <span className="text-navy-700">
              <PlatformIcon p={p.p} size={13} />
            </span>
            {p.p} <b className="font-semibold text-ink">{fmt(p.n)}</b>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Conversacion({ s }: { s: Story }) {
  const fb = s.platforms.find((p) => p.p === 'Facebook')?.n ?? 0;
  const x = s.platforms.find((p) => p.p === 'X')?.n ?? 0;
  return (
    <Slide
      headline={
        <>
          {Math.round(s.peakMonth.share)} % de la conversación se publicó en {monthLong(s.peakMonth.month)}, y {Math.round(pct(s.comentarios, s.total))} % son comentarios
        </>
      }
      lead="Los registros pertinentes se concentran tras el terremoto y en las semanas de renuncias, quejas y aspiraciones. Facebook y X llevan casi toda la conversación."
    >
      <div className="grid flex-1 gap-8 md:grid-cols-[1.55fr_1fr] md:gap-10">
        <Reveal className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[13px] font-semibold text-navy-900">Registros por semana</p>
            <Legend items={[{ label: 'Todos los registros', color: '#13315C', kind: 'line' }, { label: 'De Steven Cárdenas o sobre él', color: '#C8102E', kind: 'line' }]} />
          </div>
          <WeeklyChart s={s} />
        </Reveal>
        <Reveal className="flex flex-col gap-9">
          <div className="grid grid-cols-2 gap-6">
            <Stat value={s.total} label="registros pertinentes" size="lg" />
            <Stat value={s.peakWeek.total} label={`en la semana pico, del ${fmtDay(s.peakWeek.week)}`} size="lg" tone="red" />
          </div>
          <Platforms s={s} />
        </Reveal>
      </div>
      <div className="mt-6">
        <Takeaway>
          Facebook ({fmtPct(pct(fb, s.total))}) y X ({fmtPct(pct(x, s.total))}) concentran la muestra. Ojo con la cobertura: {fmt(s.hiloToro)} comentarios cuelgan de publicaciones donde figura Cristian Toro sin que el comentario lo nombre; pesan en Facebook, pero no se cuentan como menciones suyas.
        </Takeaway>
      </div>
    </Slide>
  );
}
