import { useEffect, useState, type ReactNode } from 'react';
import { animate, motion, useReducedMotion, type Variants } from 'motion/react';
import { ExternalLink, Facebook, Globe, Instagram, Music2, Twitter, Youtube } from 'lucide-react';
import { fmt } from '../lib/format';
import type { Plataforma } from '../lib/types';

export const EASE = [0.22, 1, 0.36, 1] as const;

/** Variantes compartidas: el contenedor escalona a sus hijos al entrar en pantalla. */
export const stagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.09, delayChildren: 0.1 } },
};

export const rise: Variants = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
};

export function Reveal({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <motion.div variants={rise} className={className}>
      {children}
    </motion.div>
  );
}

/** Pantalla: titular arriba, una visualización protagonista y el hallazgo debajo. */
export function Slide({ headline, lead, children }: { headline: ReactNode; lead?: ReactNode; children: ReactNode }) {
  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className="mx-auto flex min-h-full w-full max-w-[1240px] flex-col justify-center gap-[clamp(1.25rem,5vh,3.5rem)] px-5 py-[clamp(1.25rem,4.5vh,2.75rem)] md:px-10 xl:px-14">
      <motion.header variants={rise} className="max-w-[880px]">
        <h2 className="display text-balance text-[clamp(1.8rem,min(1.15rem+2.3vw,6vh),3.4rem)] font-medium leading-[1.05] text-navy-900">{headline}</h2>
        {lead && <p className="mt-3 max-w-[60ch] text-[clamp(1rem,0.92rem+0.3vw,1.18rem)] leading-relaxed text-ink-muted">{lead}</p>}
      </motion.header>
      <div className="flex min-h-0 flex-col">{children}</div>
    </motion.div>
  );
}

/** Cifra que cuenta desde cero al entrar a la pantalla. */
export function CountUp({ value, format = fmt, className = '' }: { value: number; format?: (n: number) => string; className?: string }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? value : 0);
  useEffect(() => {
    if (reduce) {
      setShown(value);
      return;
    }
    const c = animate(0, value, { duration: 1.1, ease: EASE, onUpdate: setShown });
    return () => c.stop();
  }, [value, reduce]);
  // El valor final queda disponible para lectores de pantalla mientras la cifra cuenta.
  return (
    <span className={className}>
      <span className="sr-only">{format(value)}</span>
      <span aria-hidden>{format(shown)}</span>
    </span>
  );
}

export function Stat({ value, label, tone = 'navy', size = 'lg', format }: { value: number; label: ReactNode; tone?: 'navy' | 'red'; size?: 'xl' | 'lg' | 'md'; format?: (n: number) => string }) {
  const sz =
    size === 'xl'
      ? 'text-[clamp(4rem,min(2.6rem+6vw,16vh),9rem)]'
      : size === 'lg'
        ? 'text-[clamp(2.6rem,min(1.9rem+2.8vw,9vh),4.8rem)]'
        : 'text-[clamp(2rem,min(1.5rem+1.8vw,6vh),3.2rem)]';
  return (
    <div>
      <CountUp value={value} format={format} className={`figure-num block ${sz} ${tone === 'red' ? 'text-accent' : 'text-navy-900'}`} />
      <p className="mt-2 max-w-[30ch] text-[15px] leading-snug text-ink-muted">{label}</p>
    </div>
  );
}

/** La conclusión de la pantalla: dos frases como máximo. */
export function Takeaway({ children }: { children: ReactNode }) {
  return (
    <motion.div variants={rise} className="max-w-[70ch] border-t border-line pt-4">
      <p className="text-[clamp(1rem,0.94rem+0.25vw,1.15rem)] leading-relaxed text-navy-900">{children}</p>
    </motion.div>
  );
}

const PLATFORM_ICON: Record<Plataforma, typeof Globe> = { X: Twitter, Facebook, Instagram, TikTok: Music2, 'Audio y video': Youtube, 'Sitios web': Globe };

export function PlatformIcon({ p, size = 15 }: { p: Plataforma; size?: number }) {
  const Icon = PLATFORM_ICON[p];
  return <Icon size={size} aria-hidden />;
}

export function SourceLink({ href }: { href: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1 text-[13px] font-semibold text-navy-700 hover:text-accent">
      Ver original <ExternalLink size={13} aria-hidden />
    </a>
  );
}
