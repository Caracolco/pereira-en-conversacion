import { motion } from 'motion/react';
import { fmt } from '../../lib/format';
import type { Story } from '../story';
import { pct } from '../story';
import { EASE, Reveal, Slide, Stat, Takeaway } from '../ui';

export default function Steven({ s }: { s: Story }) {
  const st = s.steven;
  const max = Math.max(...st.opiniones.map((o) => o.n));
  return (
    <Slide headline="¿Qué opinan quienes mencionan a Steven?" lead={<>De {fmt(st.third)} publicaciones de otras personas que lo nombran, {fmt(st.opiniones[0].n)} lo valoran bien y {fmt(st.opiniones[1].n)} lo critican.</>}>
      <div className="grid items-center gap-8 md:grid-cols-[minmax(0,0.6fr)_minmax(0,1.5fr)] md:gap-14">
        <Reveal className="flex flex-col gap-6">
          <Stat value={st.third} size="xl" tone="red" label="publicaciones de otras personas que mencionan a Steven" />
          <p className="max-w-[30ch] text-[15px] leading-snug text-ink-muted">
            Además, <b className="font-semibold text-navy-900">{fmt(st.own)}</b> publicaciones son de sus propias cuentas.
          </p>
        </Reveal>
        <Reveal>
          <ul className="space-y-[clamp(0.75rem,2.4vh,1.35rem)]">
            {st.opiniones.map((o, i) => (
              <li key={o.key} className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-x-4 gap-y-1">
                <span className="figure-num text-[clamp(2rem,min(1.5rem+1.8vw,6vh),3rem)]" style={{ color: o.key === 'crit' ? '#C8102E' : '#0B1F3A' }}>
                  {fmt(o.n)}
                </span>
                <div className="min-w-0">
                  <p className="flex items-baseline justify-between gap-3 text-[15px] font-semibold text-navy-900">
                    {o.label}
                    <span className="text-[12.5px] font-medium text-ink-faint">{Math.round(pct(o.n, st.third))} %</span>
                  </p>
                  <div className="my-1.5 h-[7px] overflow-hidden rounded-full bg-navy-50">
                    <motion.div className="h-full rounded-full" style={{ background: o.color }} initial={{ width: 0 }} animate={{ width: `${(o.n / max) * 100}%` }} transition={{ duration: 0.8, ease: EASE, delay: 0.3 + i * 0.08 }} />
                  </div>
                  <p className="text-[14px] leading-snug text-ink-muted">{o.frase}</p>
                </div>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
      <div className="mt-6">
        <Takeaway>Aquí solo cuenta lo que se dice de él. Los reclamos por la reconstrucción, la Alcaldía o el Gobierno no se cuentan como críticas a Steven.</Takeaway>
      </div>
    </Slide>
  );
}
