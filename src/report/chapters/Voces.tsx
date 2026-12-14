import { motion } from 'motion/react';
import { fmtDate } from '../../lib/format';
import type { Evidencia } from '../../lib/types';
import { PERIODO } from '../../lib/config';
import type { Story } from '../story';
import { PlatformIcon, Reveal, Slide, SourceLink, rise, stagger } from '../ui';

const TONO: Record<NonNullable<Evidencia['tono']>, { label: string; color: string }> = {
  favorable: { label: 'Favorable', color: '#2E6BB0' },
  critico: { label: 'Crítico', color: '#C8102E' },
  neutral: { label: 'Pregunta', color: '#8A94A6' },
  mixto: { label: 'Mixto', color: '#13315C' },
};

function Voz({ e }: { e: Evidencia }) {
  const t = TONO[e.tono ?? 'neutral'];
  return (
    <motion.article variants={rise} className="flex flex-col rounded-xl border border-line bg-white p-4 shadow-card xl:p-5">
      <p className="flex items-center justify-between gap-2 text-[13px] font-semibold text-navy-900">
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: t.color }} aria-hidden />
          {t.label}
        </span>
        <span className="inline-flex items-center gap-1.5 font-medium text-ink-faint">
          <PlatformIcon p={e.plataforma} size={13} /> {e.plataforma} · {fmtDate(e.fecha)}
        </span>
      </p>
      <blockquote className="mt-3 flex-1 text-[clamp(0.92rem,0.86rem+0.2vw,1.04rem)] leading-[1.4] text-ink [@media(max-height:820px)]:text-[0.9rem]">«{e.texto}»</blockquote>
      <div className="mt-3 flex items-end justify-between gap-3 [@media(max-height:820px)]:justify-end border-t border-line pt-2">
        <p className="short-hide text-[12px] leading-snug text-ink-faint">{e.contexto}</p>
        <SourceLink href={e.url} />
      </div>
    </motion.article>
  );
}

export function VocesCitas({ s }: { s: Story }) {
  return (
    <Slide headline="Voces reales de la conversación">
      <motion.div variants={stagger} initial="hidden" animate="show" className="grid gap-3 md:grid-cols-2 lg:grid-cols-3 xl:gap-4">
        {s.voces.map((e) => (
          <Voz key={e.fila} e={e} />
        ))}
        <motion.p variants={rise} className="self-center px-2 text-[14px] leading-relaxed text-ink-muted">
          Son comentarios reales, elegidos para ilustrar lo que más se repite. No son una encuesta ni hablan por toda la ciudad.
        </motion.p>
      </motion.div>
    </Slide>
  );
}

export function VocesHallazgos({ s }: { s: Story }) {
  return (
    <Slide headline="Cinco hallazgos sobre Pereira">
      <Reveal>
        <ol className="divide-y divide-line">
          {s.hallazgos.map((h, i) => (
            <li key={h.title} className="grid grid-cols-[minmax(0,6.5rem)_minmax(0,1fr)] items-baseline gap-x-5 py-[clamp(0.3rem,1.1vh,1rem)] md:grid-cols-[10rem_minmax(0,1fr)] md:gap-x-8">
              <span className={`figure-num text-[clamp(1.6rem,min(1.2rem+1.5vw,4.6vh),2.7rem)] ${i === 3 ? 'text-accent' : 'text-navy-900'}`}>{h.cifra}</span>
              <div>
                <h3 className="text-[clamp(1.02rem,0.95rem+0.3vw,1.2rem)] font-semibold leading-snug text-navy-900">{h.title}</h3>
                <p className="mt-0.5 max-w-[78ch] text-[clamp(0.92rem,0.88rem+0.15vw,1rem)] leading-snug text-ink-muted">{h.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </Reveal>
      <p className="mt-2 text-[12.5px] leading-snug text-ink-faint">
        Muestra de publicaciones digitales (TikTok, Facebook, X, Instagram y medios) entre el {fmtDate(PERIODO.desde)} y el {fmtDate(PERIODO.hasta)}. No es una encuesta ni mide intención de voto.
      </p>
    </Slide>
  );
}
