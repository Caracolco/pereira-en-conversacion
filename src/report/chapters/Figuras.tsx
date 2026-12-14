import { fmt } from '../../lib/format';
import { FIGURAS } from '../../lib/config';
import type { FiguraId } from '../../lib/types';
import type { Story } from '../story';
import { HBars } from '../parts';
import { Reveal, Slide, Takeaway } from '../ui';

export function FigurasMenciones({ s }: { s: Story }) {
  const others = s.figures.filter((f) => f.id !== 'steven');
  const maxOther = Math.max(...others.map((f) => f.direct));
  const nombre = (id: FiguraId) => FIGURAS.find((f) => f.id === id)!.nombre;
  return (
    <Slide
      headline={
        <>
          Fuera de Steven, ninguna figura pasa de {fmt(maxOther)} menciones directas; Grisales y Merheg no aparecen
        </>
      }
      lead="Cuentan solo los registros que nombran a la figura en su propio texto. La búsqueda de Brand24 se centró en Steven, por eso esta comparación describe cobertura y no popularidad."
    >
      <div className="grid flex-1 gap-8 md:grid-cols-[1.3fr_1fr] md:gap-12">
        <Reveal className="flex flex-col justify-center">
          <HBars
            rows={s.figures.map((f) => ({
              key: f.id,
              label: f.id === 'steven' ? 'Steven Cárdenas (menciones de terceros)' : nombre(f.id),
              value: f.direct,
              color: f.id === 'steven' ? '#C8102E' : '#2F5B94',
              note: f.direct ? `${fmt(f.medios)} de medios o cuentas institucionales y ${fmt(f.usuarios)} de usuarios` : 'Sin menciones en los registros pertinentes',
            }))}
            max={s.figures[0].direct}
          />
        </Reveal>
        <Reveal className="flex flex-col justify-center gap-4 text-[14.5px] leading-relaxed text-ink-muted">
          <p>
            <b className="font-semibold text-ink">No es un ranking.</b> No mide favorabilidad ni intención de voto, y el nombre de pila o el hilo no bastan para atribuir una mención.
          </p>
          <p>
            Cristian Toro tiene además {fmt(s.hiloToro)} comentarios en publicaciones suyas o sobre él que no lo nombran; no se cuentan como menciones.
          </p>
          <p>Dos comentarios que dicen «Grisales» hablan de Diana Cristina Grisales, no de Paola Andrea Grisales, y quedaron fuera.</p>
        </Reveal>
      </div>
      <div className="mt-6">
        <Takeaway>
          La brecha con Steven refleja cómo se armó la búsqueda; esta muestra no permite comparar el peso de cada figura.
        </Takeaway>
      </div>
    </Slide>
  );
}

export function FigurasEstado() {
  return (
    <Slide
      headline="Seis nombres en el debate, ninguna candidatura inscrita verificada"
      lead="Roles y estado según los textos de la muestra y fuentes consultadas hasta el 14 de diciembre de 2026. Aspirar o sonar no es estar inscrito."
    >
      <Reveal>
        <div className="overflow-hidden rounded-xl border border-line text-[13px]">
          <div className="hidden grid-cols-[1.1fr_1.5fr_1.7fr_1.4fr] gap-4 border-b border-line bg-navy-50 px-5 py-2.5 text-[12px] font-semibold uppercase tracking-wider text-ink-muted md:grid">
            <span>Figura</span>
            <span>Rol público</span>
            <span>Estado de la aspiración</span>
            <span>Cobertura en la búsqueda</span>
          </div>
          {FIGURAS.map((f) => (
            <div key={f.id} className="grid gap-x-4 gap-y-1 border-b border-line px-5 py-2 text-[13px] leading-snug last:border-0 md:grid-cols-[1.1fr_1.5fr_1.7fr_1.4fr]">
              <p className="display text-[19px] text-navy-900">{f.nombre}</p>
              <p className="text-ink-muted">{f.rol}</p>
              <p className="text-ink">{f.estado}</p>
              <p className="text-ink-muted">{f.cobertura}</p>
            </div>
          ))}
        </div>
      </Reveal>
      <div className="short-hide mt-4">
        <Takeaway>Otros nombres aparecen en la muestra (por ejemplo, Joan Manuel Ríos o el caricaturista «Matador»); este informe se limita a las seis figuras pedidas.</Takeaway>
      </div>
    </Slide>
  );
}
