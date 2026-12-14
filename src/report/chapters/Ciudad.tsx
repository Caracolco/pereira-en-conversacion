import { fmt, fmtPct } from '../../lib/format';
import { OBJ_LABEL, TEMA_ALCANCE, TEMA_FRASE, TEMA_LABEL } from '../../lib/config';
import { pct, RESUMEN, type Story } from '../story';
import { HBars } from '../parts';
import { Reveal, Slide, Takeaway } from '../ui';

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export function CiudadTemas({ s }: { s: Story }) {
  const city = s.topics.filter((t) => t.id !== 'ele');
  const [a, b] = city;
  return (
    <Slide
      headline={
        <>
          {cap(TEMA_FRASE[a.id])} y {TEMA_FRASE[b.id]} encabezan la conversación: {fmt(a.n)} y {fmt(b.n)} de {fmt(s.total)} registros
        </>
      }
      lead={`${Math.round(pct(s.cityN, s.total))} % de la muestra toca algún problema público de la ciudad. Las aspiraciones y campañas aparecen en otros ${fmt(s.eleN)} registros y se mezclan con casi todo lo demás.`}
    >
      <div className="grid flex-1 gap-8 md:grid-cols-[1.4fr_1fr] md:gap-12">
        <Reveal className="flex flex-col justify-center">
          <p className="mb-3 text-[13px] font-semibold text-navy-900">Registros por asunto de ciudad (uno puede tocar varios)</p>
          <HBars noteClass="tall-hide" rows={city.map((t) => ({ key: t.id, label: TEMA_LABEL[t.id], value: t.n, color: '#13315C', note: TEMA_ALCANCE[t.id] }))} max={a.n} total={s.total} />
        </Reveal>
        <Reveal className="flex flex-col justify-center">
          <p className="mb-3 text-[13px] font-semibold text-navy-900">Reclamos concretos más citados</p>
          <ul className="divide-y divide-line rounded-xl border border-line">
            {RESUMEN.terminos.slice(0, 6).map((t) => (
              <li key={t.label} className="flex items-baseline justify-between px-4 py-2.5 text-[14px]">
                <span className="text-ink">{t.label}</span>
                <span className="figure-num text-[22px] text-navy-900">{fmt(t.n)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[12.5px] text-ink-faint">Registros que usan el término en su texto.</p>
        </Reveal>
      </div>
      <div className="mt-5">
        <Takeaway>Los asuntos parten de la clasificación de la primera auditoría y reglas de palabras: dan el panorama, no una medición exacta. Un reclamo por estos asuntos no es, por sí solo, una crítica a una persona.</Takeaway>
      </div>
    </Slide>
  );
}

export function CiudadCriticas({ s }: { s: Story }) {
  const g = s.critGroups;
  return (
    <Slide
      headline={
        <>
          {fmtPct(pct(g.electoral, s.negativeN))} de lo negativo apunta a aspirantes o al debate electoral; {fmtPct(pct(g.ciudad, s.negativeN))}, a la gestión de la ciudad
        </>
      }
      lead="Contra quién va cada registro negativo. Un reclamo por la reconstrucción no es una crítica a Steven, y una denuncia periodística no es un hecho probado."
    >
      <div className="grid flex-1 gap-8 md:grid-cols-[1.4fr_1fr] md:gap-12">
        <Reveal className="flex flex-col justify-center">
          <HBars
            rows={s.critics.map((c) => ({
              key: c.obj,
              label: OBJ_LABEL[c.obj],
              value: c.n,
              color: c.obj === 'S' ? '#C8102E' : ['A', 'G', 'C'].includes(c.obj) ? '#2F5B94' : '#13315C',
            }))}
            total={s.negativeN}
          />
        </Reveal>
        <Reveal className="flex flex-col justify-center gap-4 text-[14.5px] leading-relaxed text-ink-muted">
          <p>
            <b className="font-semibold text-ink">{fmt(g.steven)}</b> de los {fmt(s.negativeN)} registros negativos van dirigidos a Steven; <b className="font-semibold text-ink">{fmt(g.ciudad)}</b> a la Alcaldía, el Gobierno o problemas de la ciudad.
          </p>
          <p>Los comentarios en hilos de una figura que no la nombran se clasifican como «figura del hilo» y no se le atribuyen: son descalificaciones en un hilo, no menciones.</p>
        </Reveal>
      </div>
      <div className="mt-5">
        <Takeaway>Las críticas al manejo de la emergencia son menos numerosas que las descalificaciones electorales, pero son las más concretas: predial, subsidios, seguros y empleo.</Takeaway>
      </div>
    </Slide>
  );
}
