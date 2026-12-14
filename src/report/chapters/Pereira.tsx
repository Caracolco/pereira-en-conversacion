import { motion } from 'motion/react';
import { fmt } from '../../lib/format';
import { diaLargo, type Story } from '../story';
import { monthLong, niceTicks, useWidth } from '../chart';
import { EASE, Reveal, Slide, Stat, Takeaway } from '../ui';

const H = 250;
const PAD = { t: 30, b: 30, l: 34, r: 6 };

/** Publicaciones por semana: las dos semanas con más movimiento van en rojo. */
function WeeklyBars({ s }: { s: Story }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const max = Math.max(...s.weekly.map((x) => x.total));
  const ticks = niceTicks(max, 3);
  const top = ticks[ticks.length - 1];
  const inner = Math.max(0, w - PAD.l - PAD.r);
  const slot = inner / s.weekly.length;
  const bw = Math.max(6, slot * 0.68);
  const y = (n: number) => PAD.t + (1 - n / top) * (H - PAD.t - PAD.b);
  const isPeak = (week: string) => s.peaks.some((p) => p.week === week);
  let lastMonth = '';

  return (
    <figure ref={ref} className="w-full">
      {w > 0 && (
        <svg width={w} height={H} role="img" aria-label={`Publicaciones por semana. Las semanas del ${s.peaks.map((p) => diaLargo(p.week)).join(' y del ')} concentran ${Math.round(s.peaksShare)} % del total.`}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.l} x2={w - PAD.r} y1={y(t)} y2={y(t)} stroke="#E3E8EF" strokeWidth={1} />
              <text x={PAD.l - 8} y={y(t) + 4} textAnchor="end" className="fill-ink-faint text-[11px]">
                {fmt(t)}
              </text>
            </g>
          ))}
          {s.weekly.map((x, i) => {
            const peak = isPeak(x.week);
            const x0 = PAD.l + i * slot + (slot - bw) / 2;
            const h = H - PAD.b - y(x.total);
            const month = x.week.slice(0, 7);
            const showMonth = month !== lastMonth;
            lastMonth = month;
            return (
              <g key={x.week}>
                <motion.rect
                  x={x0}
                  width={bw}
                  y={y(x.total)}
                  height={h}
                  rx={2}
                  fill={peak ? '#C8102E' : '#13315C'}
                  opacity={peak ? 1 : 0.9}
                  style={{ transformBox: 'fill-box', transformOrigin: 'bottom' }}
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  transition={{ duration: 0.8, ease: EASE, delay: 0.25 + i * 0.045 }}
                >
                  <title>{`Semana del ${diaLargo(x.week)}: ${fmt(x.total)} publicaciones`}</title>
                </motion.rect>
                {peak && (
                  <motion.text initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.1, duration: 0.5 }} x={x0 + bw / 2} y={y(x.total) - 9} textAnchor="middle" className="figure-num fill-accent text-[19px]">
                    {fmt(x.total)}
                  </motion.text>
                )}
                {showMonth && (
                  <text x={x0} y={H - 9} className="fill-ink-muted text-[12px]">
                    {monthLong(month)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}
      <figcaption className="mt-1 text-[13px] text-ink-faint">Publicaciones por semana. En rojo, las dos semanas de mayor movimiento.</figcaption>
    </figure>
  );
}

export default function Pereira({ s }: { s: Story }) {
  const [a, b] = s.peaks;
  const share = Math.round(s.canalesShare);
  return (
    <Slide headline={<>La conversación se dispara en dos momentos: finales de septiembre y mediados de noviembre</>}>
      <div className="grid items-center gap-8 md:grid-cols-[minmax(0,0.7fr)_minmax(0,2fr)] md:gap-12">
        <Reveal>
          <Stat value={s.total} size="xl" label={`publicaciones sobre Pereira y su debate político en tres meses; ${Math.round(s.tiktokShare)} % en TikTok`} />
        </Reveal>
        <Reveal className="min-w-0">
          <WeeklyBars s={s} />
        </Reveal>
      </div>
      <div className="mt-6">
        <Takeaway>
          Las semanas del {diaLargo(a.week)} y del {diaLargo(b.week)} reúnen {Math.round(s.peaksShare)} % de todo lo publicado. {share >= 70 && share <= 80 ? 'Tres de cada cuatro mensajes' : `${share} % de los mensajes`} nacen en las cuentas de Steven o en los comentarios a sus publicaciones.
        </Takeaway>
      </div>
    </Slide>
  );
}
