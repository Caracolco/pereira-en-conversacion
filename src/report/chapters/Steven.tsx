import { fmt } from '../../lib/format';
import { SG_COLOR, SS_COLOR, SS_LABEL } from '../../lib/config';
import { RESUMEN, type Story } from '../story';
import { HBars, StackBar } from '../parts';
import { Reveal, Slide, Stat, Takeaway, SS_ORDER } from '../ui';

export function StevenPresencia({ s }: { s: Story }) {
  const st = s.steven;
  const colors = ['#C8102E', '#9DB3D1', '#13315C', '#2F5B94', '#B8C2D0'];
  return (
    <Slide
      headline={
        <>
          Steven Cárdenas aparece en {fmt(st.total)} registros: {fmt(st.own)} son suyos y {fmt(st.third)} lo nombran terceros
        </>
      }
      lead="Se atribuye por nombre completo, variantes («Stiven») o cuenta, nunca por palabras clave ni por el hilo en que se publica el comentario."
    >
      <div className="grid flex-1 gap-8 md:grid-cols-[0.8fr_1.4fr] md:gap-12">
        <Reveal className="flex flex-col justify-center gap-7">
          <Stat value={st.own} label="publicaciones de sus cuentas (X, TikTok, Instagram y Facebook)" size="xl" tone="red" />
          <Stat value={st.third} label="menciones directas de terceros" size="xl" />
        </Reveal>
        <Reveal className="flex flex-col justify-center">
          <p className="mb-3 text-[13px] font-semibold text-navy-900">Contextos en que aparece</p>
          <HBars rows={st.contexts.filter((c) => c.n > 0).map((c, i) => ({ key: c.id, label: c.label, value: c.n, color: colors[i % colors.length] }))} total={st.total} />
        </Reveal>
      </div>
      <div className="mt-6">
        <Takeaway>
          {fmt(st.ownObjA)} de sus {fmt(st.own)} publicaciones critican o cuestionan a la administración municipal en la reconstrucción (seguros, demoliciones, finanzas). La revisión sumó {fmt(st.variants)} menciones con variantes del nombre («Stiven», «Steven» a secas, «Doctor Cárdenas») y no cuenta a otros «Steven», como el comentarista «Steven Gallego».
        </Takeaway>
      </div>
    </Slide>
  );
}

export function StevenSentimiento({ s }: { s: Story }) {
  const st = s.steven;
  const order = SS_ORDER;
  const toParts = (c: Record<string, number>, map: Record<string, string>) =>
    order.map((k) => ({ key: k, label: SS_LABEL[k], n: (c[map[k]] as number) ?? 0, color: SS_COLOR[k] }));
  const rev = comparacion();
  return (
    <Slide
      headline={
        <>
          Leídas una a una, {fmt(rev.revision.n ?? 0)} de {fmt(sum(rev.revision))} menciones de terceros lo critican; la clasificación automática marcaba {fmt(rev.excel.n ?? 0)}
        </>
      }
      lead={`Sentimiento dirigido específicamente a Steven. Una queja por la reconstrucción, el Gobierno o la Alcaldía no cuenta como crítica a él. Las cifras de la derecha cubren las ${fmt(st.third)} menciones de terceros de la base final: las ${fmt(sum(rev.revision))} de la primera auditoría y ${fmt(st.third - sum(rev.revision))} halladas por variantes del nombre.`}
    >
      <div className="grid flex-1 gap-8 md:grid-cols-[1.4fr_1fr] md:gap-12">
        <Reveal className="flex flex-col justify-center gap-6">
          <StackBar title={`Revisión manual de las mismas ${fmt(sum(rev.revision))} menciones de la primera auditoría`} parts={toParts(rev.revision, { p: 'p', u: 'u', m: 'm', n: 'n', d: 'd' })} />
          <StackBar title="Clasificación sugerida por la primera auditoría" parts={toParts(rev.excel, { p: 'p', u: 'u', m: 'm', n: 'n', d: 'd' })} delay={0.4} />
          <StackBar
            title="Sentimiento original de Brand24 (general, no dirigido)"
            parts={[
              { key: 'p', label: 'Positivo', n: rev.brand24.positivo ?? 0, color: SG_COLOR.P },
              { key: 'u', label: 'Neutral', n: rev.brand24.neutral ?? 0, color: SG_COLOR.U },
              { key: 'n', label: 'Negativo', n: rev.brand24.negativo ?? 0, color: SG_COLOR.N },
              { key: 'd', label: 'Sin dato', n: rev.brand24.vacio ?? 0, color: SG_COLOR.D },
            ]}
            delay={0.6}
          />
        </Reveal>
        <Reveal className="flex flex-col justify-center gap-5">
          <div className="grid grid-cols-2 gap-5">
            <Stat value={st.ss.n} label="críticas dirigidas a él" tone="red" size="lg" />
            <Stat value={st.ss.p} label="valoraciones favorables" size="lg" />
            <Stat value={st.ss.m} label="mixtas" size="md" />
            <Stat value={st.ss.u} label="informativas o sin valoración" size="md" />
          </div>
        </Reveal>
      </div>
      <div className="mt-6">
        <Takeaway>
          Las críticas suelen reprocharle callar frente al Gobierno nacional o usar la tragedia con fines políticos; los elogios, su trabajo con damnificados. La queja de una veeduría ({fmt(st.veeduria)} registros) se trata como alegación: ningún texto establece una irregularidad.
        </Takeaway>
      </div>
    </Slide>
  );
}

function comparacion() {
  const c = RESUMEN.comparacionSteven;
  return { revision: c.revision as Record<string, number>, excel: c.excel as Record<string, number>, brand24: c.brand24 as Record<string, number> };
}
const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
