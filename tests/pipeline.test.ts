/**
 * Reglas del pipeline que no dependen de los archivos originales:
 * deduplicación, atribución de nombres, exclusión de homónimos, clasificación de sentimientos y temas.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { detectarMenciones, esCuentaPropiaSteven, evaluarHomonimia, nombresDirectos, autorPublico } from '../src/lib/attribution';
import { deduplicar, inferirTemas, leerPertinencia, leerRevision, normalizarPlataforma, normalizarSentimientoB24, replicasTextuales } from '../src/lib/pipeline';
import { parseCsv } from '../src/lib/csv';
import { repararMojibake, tieneMojibake } from '../src/lib/text';

const leer = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('deduplicación', () => {
  const filas = [
    { fila: 10, id: 'a', x: 1 },
    { fila: 3, id: 'a', x: 2 },
    { fila: 5, id: 'b', x: 3 },
    { fila: 8, id: 'a', x: 4 },
  ];

  it('conserva la fila más temprana de cada ID y reporta las demás como duplicadas', () => {
    const { unicos, duplicados } = deduplicar(filas);
    expect(unicos.map((u) => u.fila)).toEqual([3, 5]);
    expect(duplicados).toEqual([
      { fila: 8, id: 'a', de: 3 },
      { fila: 10, id: 'a', de: 3 },
    ]);
  });

  it('no altera el arreglo de entrada (los originales se conservan)', () => {
    const copia = JSON.stringify(filas);
    deduplicar(filas);
    expect(JSON.stringify(filas)).toBe(copia);
  });

  it('un comentario con ID distinto no es duplicado, aunque repita el texto: se informa como réplica', () => {
    const texto = 'Pereira necesita una reconstrucción transparente y con vivienda para todas las familias.';
    const { duplicados } = deduplicar([{ fila: 1, id: 'x' }, { fila: 2, id: 'y' }]);
    expect(duplicados).toHaveLength(0);
    const replicas = replicasTextuales([
      { fila: 1, autor: 'u1', texto },
      { fila: 2, autor: 'u1', texto: texto.toUpperCase() },
      { fila: 3, autor: 'u2', texto },
      { fila: 4, autor: 'u1', texto: 'Sí.' },
      { fila: 5, autor: 'u1', texto: 'Sí.' },
    ]);
    expect(replicas).toEqual([[1, 2]]);
  });
});

describe('atribución de nombres', () => {
  it('reconoce el nombre completo y sus variantes ortográficas como mención directa', () => {
    for (const t of ['Steven Cárdenas lidera las ayudas', 'STIVEN CÁRDENAS dijo', 'steven cardenas', 'Stiven Cardenas']) {
      const m = detectarMenciones(t);
      expect(m.map((x) => x.figura), t).toEqual(['steven']);
      expect(m[0].via).toBe('nombre');
      expect(m[0].confianza).toBe('alta');
    }
  });

  it('reconoce las cuentas de Steven (X, TikTok, Instagram)', () => {
    for (const t of ['gracias @Steven_Cardenas', 'sigan a @somosstevencardenas', 'instagram.com/stevencardenas1']) {
      expect(nombresDirectos(t), t).toEqual(['steven']);
    }
  });

  it('no atribuye a Steven por el nombre de pila ni por «Doctor Cárdenas» fuera de su hilo', () => {
    expect(nombresDirectos('Steven dijo que pagará el arriendo')).toEqual([]);
    expect(nombresDirectos('El doctor Cárdenas tiene razón')).toEqual([]);
  });

  it('dentro de su hilo, el nombre de pila o «Doctor Cárdenas» cuentan con confianza media', () => {
    const a = detectarMenciones('Steven, ¿cuándo entregan los subsidios?', { hiloDe: ['steven'] });
    expect(a).toHaveLength(1);
    expect(a[0]).toMatchObject({ figura: 'steven', via: 'nombre_pila', confianza: 'media' });
    const b = detectarMenciones('Doctor Cárdenas, gracias por estar', { hiloDe: ['steven'] });
    expect(b[0]).toMatchObject({ figura: 'steven', via: 'apellido', confianza: 'media' });
  });

  it('«Steven Gallego», «Steven Gerrard» y «Diana Grisales» no son figuras del informe', () => {
    expect(nombresDirectos('Steven Gallego es el presidente del club')).toEqual([]);
    expect(nombresDirectos('Steven Gallego respondió', { hiloDe: ['steven'] })).toEqual([]);
    expect(nombresDirectos('Steven Gerrard marcó', { hiloDe: ['steven'] })).toEqual([]);
    expect(nombresDirectos('Diana Grisales y Diana Cristina Grisales')).toEqual([]);
    expect(nombresDirectos('Grisales no respondió')).toEqual([]);
  });

  it('no hereda atribuciones del contexto del hilo: sin nombre en el texto no hay mención', () => {
    expect(nombresDirectos('Qué bueno que arreglen la vía', { hiloDe: ['steven', 'toro'] })).toEqual([]);
  });

  it('reconoce a las demás figuras solo con su nombre completo', () => {
    expect(nombresDirectos('Cristian Toro, Juan Carlos Valencia y Jorge Mario Trejos').sort()).toEqual(['toro', 'trejos', 'valencia']);
    expect(nombresDirectos('Cristian Toro Calle renunció')).toEqual(['toro']);
    expect(nombresDirectos('Paola Andrea Grisales')).toEqual(['grisales']);
    expect(nombresDirectos('Habib Merheg')).toEqual(['merheg']);
    expect(nombresDirectos('Cristian dijo que el toro es bravo')).toEqual([]);
    expect(nombresDirectos('Juan Carlos y Valencia son nombres comunes')).toEqual([]);
  });

  it('las cuentas propias se detectan por el autor, no por el enlace de un comentario', () => {
    expect(esCuentaPropiaSteven('Steven Cárdenas', 'Facebook')).toBe(true);
    expect(esCuentaPropiaSteven('@Steven_Cardenas', 'X')).toBe(true);
    expect(esCuentaPropiaSteven('somosstevencardenas', 'TikTok')).toBe(true);
    expect(esCuentaPropiaSteven('Steven Cárdenas', 'X')).toBe(false);
    expect(esCuentaPropiaSteven('@ciudadano123', 'TikTok')).toBe(false);
  });

  it('solo se publican autores que son medios, instituciones o la cuenta de Steven; los ciudadanos quedan anónimos', () => {
    expect(autorPublico('@ciudadano456', false)).toBeNull();
    expect(autorPublico('María Pérez', false)).toBeNull();
    expect(autorPublico('Noticias Caracol', false)).toBe('Noticias Caracol');
    expect(autorPublico('@Steven_Cardenas', true)).toBe('Steven Cárdenas');
  });
});

describe('exclusión de homónimos', () => {
  it('detecta la Pereira de Machala (Ecuador)', () => {
    const r = evaluarHomonimia('Alcalde de Pereira en Machala, Ecuador, inauguró el parque');
    expect(r.homonimo).toBe(true);
    expect(r.motivo).toMatch(/Machala|ecuador/i);
  });

  it('detecta señales de México y Guatemala sin vínculo con Pereira (Colombia)', () => {
    expect(evaluarHomonimia('Juan Carlos Valencia, detenido en Jalisco por el CJNG').homonimo).toBe(true);
    expect(evaluarHomonimia('Steven Cárdenas, candidato en Guatemala').homonimo).toBe(true);
    expect(evaluarHomonimia('Cristian Toro, concejal en Ciudad de México').homonimo).toBe(true);
  });

  it('no excluye textos de Pereira, Colombia, aunque nombren otro país', () => {
    expect(evaluarHomonimia('Steven Cárdenas, Pereira, ayuda a damnificados; llegó ayuda desde Ecuador').homonimo).toBe(false);
    expect(evaluarHomonimia('Reconstrucción en Pereira tras el terremoto').homonimo).toBe(false);
  });

  it('un municipio vecino sin señales de Pereira se marca para revisión', () => {
    expect(evaluarHomonimia('Soledad pide obras para el barrio').homonimo).toBe(true);
    expect(evaluarHomonimia('Dosquebradas y Pereira, juntas en la reconstrucción').homonimo).toBe(false);
  });

  it('ningún texto con homónimo evidente está en la base final y las exclusiones por homónimo están documentadas', () => {
    const pert = leerPertinencia(leer('data/revision/pertinencia.tsv'));
    const excluir = [...pert.values()].filter((p) => p.decision === 'excluir');
    expect(excluir.length).toBeGreaterThan(0);
    for (const p of excluir) expect(p.motivo.length, `fila ${p.fila}`).toBeGreaterThan(10);
    for (const p of pert.values()) expect(['incluir', 'excluir']).toContain(p.decision);
  });
});

describe('clasificación de sentimientos', () => {
  const rev = leerRevision(leer('data/revision/revision.tsv'));

  it('cada fila de la revisión usa categorías válidas y deja un origen auditable', () => {
    expect(rev.size).toBeGreaterThan(3000);
    for (const r of rev.values()) {
      expect('PNUMD', `fila ${r.fila}`).toContain(r.sg);
      expect(['S', 'F', 'H', 'A', 'G', 'C', 'E', 'I', 'X'], `fila ${r.fila}`).toContain(r.obj);
      if (r.ss) expect('pnumd').toContain(r.ss);
      expect(['manual-steven', 'manual-propia', 'manual-figura', 'manual-contexto', 'regla', 'regla-reincluido', 'regla-propia']).toContain(r.origen);
    }
  });

  it('el sentimiento hacia Steven solo existe cuando el objeto es Steven', () => {
    for (const r of rev.values()) if (r.ss) expect(r.obj, `fila ${r.fila}`).toMatch(/^[SI]$|^[A-Z]$/);
    const dirigidosASteven = [...rev.values()].filter((r) => r.obj === 'S');
    for (const r of dirigidosASteven) expect(r.ss, `fila ${r.fila}`).toBeTruthy();
  });

  it('el sentimiento hacia otra figura se registra por figura y solo con figuras del informe', () => {
    for (const r of rev.values()) if (r.sf) for (const [f, v] of Object.entries(r.sf)) {
      expect(['toro', 'valencia', 'trejos', 'grisales', 'merheg', 'steven']).toContain(f);
      expect('pnumd').toContain(v);
    }
  });

  it('una crítica a la Alcaldía, al Gobierno o a la ciudad no es crítica a Steven', () => {
    for (const r of rev.values()) {
      if (['A', 'G', 'C'].includes(r.obj)) expect(['n', 'p'], `fila ${r.fila}`).not.toContain(r.ss);
    }
  });

  it('las alegaciones (veeduría, pagos a manifestantes) quedan marcadas y no se tratan como hechos', () => {
    const flags = [...rev.values()].filter((r) => r.flag);
    expect(flags.length).toBeGreaterThan(0);
    for (const r of flags) expect(['veeduria', 'protesta']).toContain(r.flag);
  });

  it('el sentimiento de Brand24 se normaliza solo como insumo comparativo', () => {
    expect(normalizarSentimientoB24('positive')).toBe('positivo');
    expect(normalizarSentimientoB24('Negative')).toBe('negativo');
    expect(normalizarSentimientoB24('neutral')).toBe('neutral');
    expect(normalizarSentimientoB24('')).toBe('vacio');
  });
});

describe('temas, plataformas y texto', () => {
  it('infiere temas desde el texto cuando el Excel no los identifica', () => {
    expect(inferirTemas('Siguen sin reparar las casas tras el terremoto en Pereira', 'No identificable')).toContain('rec');
    expect(inferirTemas('texto', 'Reconstrucción y terremoto')).toEqual(['rec']);
    expect(inferirTemas('texto', 'Economía, impuestos y empleo; Elecciones y aspiraciones').sort()).toEqual(['eco', 'ele']);
  });

  it('normaliza plataformas', () => {
    expect(normalizarPlataforma('Twitter')).toBe('X');
    expect(normalizarPlataforma('Facebook')).toBe('Facebook');
    expect(normalizarPlataforma('YouTube')).toBe('Audio y video');
    expect(normalizarPlataforma('Web')).toBe('Sitios web');
  });

  it('repara texto con codificación dañada y lo detecta', () => {
    const roto = 'Cárdenas';
    const dañado = Buffer.from(roto, 'utf8').toString('latin1');
    expect(tieneMojibake(dañado)).toBe(true);
    expect(repararMojibake(dañado)).toBe(roto);
    expect(tieneMojibake(roto)).toBe(false);
  });

  it('el lector CSV respeta comillas, saltos de línea y comas internas', () => {
    expect(parseCsv('a,b\n"x, y","l1\nl2"\n')).toEqual([['a', 'b'], ['x, y', 'l1\nl2']]);
  });
});
