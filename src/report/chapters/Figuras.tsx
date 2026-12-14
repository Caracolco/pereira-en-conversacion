import { motion } from 'motion/react';
import { fmt } from '../../lib/format';
import type { Story } from '../story';
import { EASE, Reveal, Slide, Takeaway } from '../ui';

export default function Figuras({ s }: { s: Story }) {
  const max = Math.max(...s.figures.map((f) => f.n));
  const otros = s.figures.filter((f) => f.id !== 'steven');
  const [a, b] = otros;
  const pocas = otros.filter((f) => f.n <= 1);
  return (
    <Slide headline={`${a.nombre} y ${b.nombre} son los otros nombres que más aparecen`} lead="Veces que otras personas nombran a cada figura del debate público.">
      <Reveal>
        <ul className="space-y-[clamp(0.7rem,2.2vh,1.25rem)]">
          {s.figures.map((f, i) => (
            <li key={f.id} className="grid grid-cols-[minmax(0,11rem)_minmax(0,1fr)_4.5rem] items-center gap-x-4 md:grid-cols-[13rem_minmax(0,1fr)_5rem]">
              <span className="text-[clamp(0.98rem,0.9rem+0.3vw,1.15rem)] font-medium text-navy-900">{f.nombre}</span>
              <div className="h-[14px] overflow-hidden rounded-full bg-navy-50">
                <motion.div className="h-full rounded-full" style={{ background: f.id === 'steven' ? '#C8102E' : '#13315C' }} initial={{ width: 0 }} animate={{ width: `${(f.n / max) * 100}%` }} transition={{ duration: 0.9, ease: EASE, delay: 0.25 + i * 0.09 }} />
              </div>
              <span className="figure-num text-right text-[clamp(1.6rem,min(1.3rem+1.2vw,5vh),2.4rem)] text-navy-900">{fmt(f.n)}</span>
            </li>
          ))}
        </ul>
      </Reveal>
      <div className="mt-8">
        <Takeaway>
          La búsqueda partió del nombre de Steven, así que esta comparación muestra cuánto se nombra a cada figura, no cuánto apoyo tiene.{pocas.length ? ` ${pocas.map((f) => f.nombre).join(' y ')} casi no aparecen.` : ''}
        </Takeaway>
      </div>
    </Slide>
  );
}
