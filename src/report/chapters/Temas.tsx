import { motion } from 'motion/react';
import { fmt } from '../../lib/format';
import type { Story } from '../story';
import { EASE, Reveal, Slide, Takeaway } from '../ui';

export default function Temas({ s }: { s: Story }) {
  const max = Math.max(...s.topics.map((t) => t.n));
  return (
    <Slide headline="Estos son los temas que más se repiten cuando se habla de Pereira">
      <Reveal>
        <ol className="grid gap-x-12 gap-y-[clamp(1.25rem,4vh,2.5rem)] md:grid-cols-2">
          {s.topics.map((t, i) => (
            <li key={t.id} className="border-t border-line pt-4">
              <div className="flex items-baseline gap-4">
                <span className={`figure-num text-[clamp(3rem,min(2.2rem+3.4vw,11vh),5.6rem)] ${i === 0 ? 'text-accent' : 'text-navy-900'}`}>{fmt(t.n)}</span>
                <h3 className="text-[clamp(1.05rem,0.95rem+0.4vw,1.3rem)] font-semibold leading-tight text-navy-900">{t.label}</h3>
              </div>
              <div className="my-2.5 h-[5px] overflow-hidden rounded-full bg-navy-50">
                <motion.div className="h-full rounded-full" style={{ background: i === 0 ? '#C8102E' : '#13315C' }} initial={{ width: 0 }} animate={{ width: `${(t.n / max) * 100}%` }} transition={{ duration: 0.9, ease: EASE, delay: 0.3 + i * 0.1 }} />
              </div>
              <p className="max-w-[44ch] text-[clamp(0.98rem,0.92rem+0.25vw,1.1rem)] leading-snug text-ink-muted">{t.frase}</p>
            </li>
          ))}
        </ol>
      </Reveal>
      <div className="mt-8">
        <Takeaway>
          {Math.round(s.cityShare)} % de lo que dicen las demás personas toca algún problema de la ciudad. El debate sobre aspirantes y campañas aparece en otras {fmt(s.eleN)} publicaciones.
        </Takeaway>
      </div>
    </Slide>
  );
}
