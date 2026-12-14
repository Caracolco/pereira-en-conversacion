import { useState } from 'react';
import { Download } from 'lucide-react';
import { fmt } from '../../lib/format';
import { SG_COLOR, SG_LABEL } from '../../lib/config';
import type { Evidencia, Sg } from '../../lib/types';
import { pct, type Story } from '../story';
import { EvidenceCard, StackBar } from '../parts';
import { AUDIT_URL, Dialog, LinkButton, Reveal, Slide, SG_ORDER, SentimentTag, SourceLink, Stat, Takeaway } from '../ui';
import { PlatformIcon } from '../ui';
import { fmtDate } from '../../lib/format';

export function VocesTono({ s }: { s: Story }) {
  const r = s.sentiment.revision;
  const b = s.sentiment.brand24;
  const brand: Record<Sg, number> = { P: b.positivo, U: b.neutral, M: 0, N: b.negativo, D: b.vacio };
  return (
    <Slide
      headline={
        <>
          Al leer el contenido, los registros negativos pasan de {fmt(b.negativo)} a {fmt(r.N)}; la mayoría es neutral o informativa
        </>
      }
      lead="Brand24 clasifica por tono general. La revisión distingue a quién va dirigido el tono, y marca como mixtos los casos con elogio y reproche a la vez."
    >
      <div className="grid flex-1 gap-8 md:grid-cols-[1.5fr_1fr] md:gap-12">
        <Reveal className="flex flex-col justify-center gap-7">
          <StackBar title="Revisión del contenido" parts={SG_ORDER.map((k) => ({ key: k, label: SG_LABEL[k], n: r[k], color: SG_COLOR[k] }))} />
          <StackBar title="Sentimiento original de Brand24" parts={SG_ORDER.map((k) => ({ key: k, label: k === 'D' ? 'Sin dato' : SG_LABEL[k], n: brand[k], color: SG_COLOR[k] })).filter((p) => p.key !== 'M')} delay={0.4} />
        </Reveal>
        <Reveal className="grid grid-cols-2 content-center gap-6">
          <Stat value={r.U} label="neutrales o informativos" size="lg" />
          <Stat value={r.N} label="de tono negativo" size="lg" tone="red" />
          <Stat value={r.P} label="de tono positivo" size="md" />
          <Stat value={r.M + r.D} label="mixtos o no determinables" size="md" />
        </Reveal>
      </div>
      <div className="mt-6">
        <Takeaway>
          Gran parte del tono negativo son descalificaciones en hilos de aspirantes y reclamos por la emergencia. {Math.round(pct(r.N, s.total))} % de tono negativo describe la muestra, no a la ciudadanía.
        </Takeaway>
      </div>
    </Slide>
  );
}

export function VocesEvidencias({ s }: { s: Story }) {
  const [open, setOpen] = useState<Evidencia | null>(null);
  return (
    <Slide headline="Ocho voces reales: elogios, críticas, preguntas y reclamos" lead="Comentarios literales, sin editar, de la muestra. Los ciudadanos permanecen anónimos; el enlace lleva a la publicación original.">
      <Reveal>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {s.evidencias.map((e) => (
            <EvidenceCard key={e.fila} e={e} onOpen={() => setOpen(e)} />
          ))}
        </div>
      </Reveal>
      <Dialog open={!!open} onClose={() => setOpen(null)} title={open?.etiqueta ?? ''}>
        {open && (
          <>
            <blockquote className="rounded-lg bg-navy-50 p-4 text-[15.5px] leading-relaxed">«{open.texto}»</blockquote>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-ink-muted">
              <SentimentTag s={open.sg} />
              <span className="inline-flex items-center gap-1.5">
                <PlatformIcon p={open.plataforma} size={13} /> {open.plataforma}
              </span>
              <span>
                {open.autor}, {fmtDate(open.fecha)}
              </span>
            </div>
            <p>
              <b className="font-semibold">Contexto:</b> {open.contexto}.
            </p>
            {open.nota && (
              <p>
                <b className="font-semibold">Lectura:</b> {open.nota}.
              </p>
            )}
            <SourceLink href={open.url} />
          </>
        )}
      </Dialog>
    </Slide>
  );
}

export function VocesConclusiones({ s }: { s: Story }) {
  const [open, setOpen] = useState(false);
  const a = s.audit;
  return (
    <Slide headline="Cinco conclusiones sobre lo que sí se puede afirmar">
      <ol className="grid flex-1 content-start gap-3.5">
        {s.conclusions.map((c, i) => (
          <Reveal key={c.title}>
            <li className="grid grid-cols-[2.2rem_1fr] items-baseline gap-x-3">
              <span className="figure-num text-[2rem] text-accent">{i + 1}</span>
              <div>
                <p className="text-[16px] font-semibold leading-snug text-navy-900">{c.title}</p>
                <p className="mt-0.5 text-[14.5px] leading-snug text-ink-muted">{c.text}</p>
              </div>
            </li>
          </Reveal>
        ))}
      </ol>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <p className="max-w-[62ch] text-[13px] leading-snug text-ink-faint">
          Muestra de conversación digital capturada por Brand24: no mide intención de voto, probabilidad de ganar ni representa a la población de Pereira.
        </p>
        <div className="flex items-center gap-5">
          <LinkButton onClick={() => setOpen(true)}>Cómo se hizo y límites</LinkButton>
          <a href={AUDIT_URL} download className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-navy-700 underline decoration-navy-300 underline-offset-4 hover:decoration-navy-700">
            <Download size={14} aria-hidden /> Auditoría (CSV)
          </a>
        </div>
      </div>
      <Dialog open={open} onClose={() => setOpen(false)} title="Cómo se hizo y límites">
        <p>
          <b className="font-semibold">De {fmt(a.original)} a {fmt(a.finales)}.</b> La exportación de Brand24 trae {fmt(a.original)} registros. La primera auditoría dejó {fmt(a.incluidos)} pertinentes, {fmt(a.excluidos)} excluidos, {fmt(a.revisar)} pendientes y {fmt(a.duplicados)} duplicados por ID. La revisión devolvió {fmt(a.reincluidos)} registros (por ejemplo, publicaciones propias de Steven en Instagram y comentarios en sus videos) y excluyó {fmt(a.excluidosRevision)} (spam, enlaces sin contenido y otros municipios): {fmt(a.finales)} registros. Los {fmt(a.revisar)} pendientes siguen fuera hasta su revisión.
        </p>
        <p>
          <b className="font-semibold">Homónimos.</b> {fmt(a.busquedaAjena)} exclusiones corresponden a búsquedas ajenas (sobre todo publicaciones de Machala, Ecuador, y nombres coincidentes de México y Guatemala), {fmt(a.sinVinculo)} a registros sin vínculo verificable y {fmt(a.homonimoDeportivo)} a homónimos o noticias deportivas.
        </p>
        <p>
          <b className="font-semibold">Steven.</b> La primera auditoría atribuyó {fmt(a.steven)} registros a Steven ({fmt(a.propias)} propios y {fmt(a.terceros)} de terceros). Tras la revisión son {fmt(s.steven.total)}: {fmt(s.steven.own)} propios y {fmt(s.steven.third)} de terceros.
        </p>
        <p>
          <b className="font-semibold">Sentimiento.</b> No se copió el de Brand24. Las menciones a las seis figuras, las publicaciones propias y las evidencias se leyeron una a una; los comentarios contextuales sin nombre se clasificaron con reglas léxicas auditables. Cada decisión está en el repositorio, con su origen.
        </p>
        <p>
          <b className="font-semibold">Límites.</b> La búsqueda depende de palabras clave y capturas de Brand24, no cubre por igual a todas las figuras y no es representativa. No se infiere intención de voto ni probabilidades. Las denuncias que se citan son alegaciones. Las URL originales pueden cambiar o desaparecer.
        </p>
      </Dialog>
    </Slide>
  );
}
