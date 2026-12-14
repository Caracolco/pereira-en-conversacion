import type { FiguraId, Formato, Obj, Plataforma, Sg, Ss, TemaId } from './types';

export const PERIODO = { desde: '2026-09-15', hasta: '2026-12-14' };

export const TEMA_LABEL: Record<TemaId, string> = {
  rec: 'Reconstrucción y terremoto',
  eco: 'Economía, impuestos y empleo',
  ges: 'Transparencia y gestión pública',
  mov: 'Movilidad e infraestructura',
  sal: 'Salud y educación',
  srv: 'Servicios públicos y entorno',
  seg: 'Seguridad y convivencia',
  ele: 'Elecciones y aspiraciones',
};

export const TEMA_FRASE: Record<TemaId, string> = {
  rec: 'la reconstrucción',
  eco: 'la economía y el empleo',
  ges: 'la gestión pública',
  mov: 'la movilidad y la infraestructura',
  sal: 'la salud y la educación',
  srv: 'los servicios públicos',
  seg: 'la seguridad',
  ele: 'las aspiraciones electorales',
};

export const TEMA_ALCANCE: Record<TemaId, string> = {
  rec: 'demoliciones, vivienda, damnificados, ayudas y Fondo Milagro',
  eco: 'predial, industria y comercio, nómina, empleo y empresarios',
  ges: 'seguros, contratos, finanzas, veedurías y rendición de cuentas',
  mov: 'aeropuerto, puentes, pico y placa, vías y transporte',
  sal: 'red hospitalaria, IPS, colegios y universidades',
  srv: 'agua, energía, aseo y medio ambiente',
  seg: 'delincuencia, convivencia y orden público',
  ele: 'aspiraciones, campañas, partidos y candidaturas',
};

/** Orden de las reglas: la primera coincidencia no excluye a las demás (un registro puede tener varios temas). */
export const TEMA_REGLAS: [TemaId, RegExp][] = [
  ['rec', /terremoto|sismo|damnific|reconstru|demolici|escombro|invico|fondo milagro|subsidio de arriendo|vivienda|sepultad|implosi/i],
  ['eco', /predial|desempleo|empleos?\b|econom[ií]a|empresari|industria y comercio|n[oó]mina|impuesto|comerciantes?|lucro cesante|reactivaci/i],
  ['ges', /transparencia|contrataci|contratos?\b|contratistas?|procuradur|veedur|derroche|corrupci|recursos p[uú]blicos|deuda|finanzas|reclamaci|aseguradora|seguros?\b|rendici[oó]n de cuentas|presupuesto/i],
  ['mov', /pico y placa|aeropuerto|puente|v[ií]as?\b|movilidad|transporte|pasajes|tr[aá]nsito|obras?\b|aeromateca/i],
  ['sal', /salud|hospital|\bips\b|\beps\b|educaci[oó]n|colegio|escuela|universidad|matr[ií]cula/i],
  ['srv', /acueducto|agua\b|energ[ií]a el[eé]ctrica|basuras?\b|aseo|alcantarillado|servicios p[uú]blicos|medio ambiente/i],
  ['seg', /inseguridad|seguridad ciudadana|hurto|sicari|homicid|delincuen|polic[ií]a|extorsi/i],
  ['ele', /candidat|aspira|campa[ñn]a|elecci|votar|\bvoto|precandid|gobernaci[oó]n|firmas|\baval\b|sucesor|pr[oó]ximo alcalde/i],
];

export const EXCEL_TEMA: Record<string, TemaId> = {
  'Reconstrucción y terremoto': 'rec',
  'Economía, impuestos y empleo': 'eco',
  'Transparencia y gestión pública': 'ges',
  'Movilidad e infraestructura': 'mov',
  'Salud y educación': 'sal',
  'Servicios públicos y entorno': 'srv',
  'Seguridad y convivencia': 'seg',
  'Elecciones y aspiraciones': 'ele',
};

export const TEMAS_CIUDAD: TemaId[] = ['rec', 'eco', 'ges', 'mov', 'sal', 'srv', 'seg'];

export const SG_LABEL: Record<Sg, string> = { P: 'Positivo', N: 'Negativo', U: 'Neutral o informativo', M: 'Mixto', D: 'No determinable' };
export const SS_LABEL: Record<Ss, string> = { p: 'Positivo', n: 'Negativo', u: 'Informativo o sin valoración', m: 'Mixto', d: 'No determinable' };
export const SG_COLOR: Record<Sg, string> = { P: '#2E6BB0', N: '#C8102E', U: '#B8C2D0', M: '#13315C', D: '#5B6678' };
export const SS_COLOR: Record<Ss, string> = { p: '#2E6BB0', n: '#C8102E', u: '#B8C2D0', m: '#13315C', d: '#5B6678' };

export const OBJ_LABEL: Record<Obj, string> = {
  S: 'Steven Cárdenas',
  F: 'Otra figura nombrada',
  H: 'Figura del hilo (sin nombrarla)',
  A: 'Alcaldía y administración municipal',
  G: 'Gobierno nacional, departamental o clase política',
  C: 'Problemáticas de la ciudad',
  E: 'Debate electoral general',
  I: 'Informativa, sin valoración',
  X: 'Sin objetivo identificable',
};

export const PLATAFORMAS: Plataforma[] = ['Facebook', 'X', 'TikTok', 'Sitios web', 'Audio y video', 'Instagram'];
export const FORMATOS: Formato[] = ['Comentario', 'Publicación', 'Video', 'Artículo'];

export interface FiguraInfo {
  id: FiguraId;
  nombre: string;
  /** Cargo o rol público según los textos y fuentes consultadas. */
  rol: string;
  /** Estado de la aspiración, redactado sin afirmar candidaturas inscritas. */
  estado: string;
  variantes: string;
  cobertura: string;
}

export const FIGURAS: FiguraInfo[] = [
  {
    id: 'steven',
    nombre: 'Steven Cárdenas',
    rol: 'Exconcejal de Pereira; liderazgo visible en ayudas a damnificados',
    estado: 'Medios y veedurías lo llaman «precandidato» a la Alcaldía de Pereira; no hay inscripción verificada en la base',
    variantes: 'Steven, Stiven, @Steven_Cardenas, @somosstevencardenas, @stevencardenas1',
    cobertura: 'Es el sujeto de la búsqueda: la mejor cobertura de las seis figuras',
  },
  {
    id: 'toro',
    nombre: 'Cristian Toro',
    rol: 'Exsecretario de Desarrollo Económico y Competitividad (renunció el 29 de septiembre de 2026)',
    estado: 'Textos lo describen como «opción» para la Alcaldía; se reportan obstáculos en el Partido de la U; sin inscripción verificada',
    variantes: 'Cristian Toro, Cristian Toro Calle',
    cobertura: 'Cobertura incidental: muchos comentarios cuelgan de publicaciones suyas sin nombrarlo',
  },
  {
    id: 'valencia',
    nombre: 'Juan Carlos Valencia',
    rol: 'Presidente de la Asamblea de Risaralda; anunció su renuncia a la curul (13 de octubre)',
    estado: 'Descrito como «aspirante» y ligado al Partido de la U; sin inscripción verificada',
    variantes: 'Juan Carlos Valencia, Juan Carlos Valencia Montoya',
    cobertura: 'Incidental; se descartaron seis registros del narcotráfico mexicano con su mismo nombre',
  },
  {
    id: 'trejos',
    nombre: 'Jorge Mario Trejos',
    rol: 'Exsecretario de Gobierno de Pereira (renunció en septiembre u octubre de 2026)',
    estado: '«Algunos círculos lo postulan como precandidato» para 2027; sin declaración propia en la base',
    variantes: 'Jorge Mario Trejos',
    cobertura: 'Muy baja: aparece casi siempre en notas colectivas',
  },
  {
    id: 'grisales',
    nombre: 'Paola Andrea Grisales',
    rol: 'Nombre que consta en el listado oficial del Concejo de Pereira (consulta del 14 de diciembre de 2026)',
    estado: 'Figura del debate público; figurar en el listado no equivale a una candidatura inscrita',
    variantes: 'Paola Andrea Grisales, Paola Grisales',
    cobertura: 'Una sola mención directa en la base; cobertura muy baja. Los comentarios que dicen «Grisales» sin más se refieren a otras personas y no se cuentan',
  },
  {
    id: 'merheg',
    nombre: 'Habib Merheg',
    rol: 'Figura política regional citada en una columna de opinión del 30 de noviembre de 2026',
    estado: 'La columna especula con una posible aspiración; no confirma candidatura',
    variantes: 'Habib Merheg',
    cobertura: 'Sin menciones en la muestra',
  },
];

export const FIGURA_NOMBRE: Record<FiguraId, string> = Object.fromEntries(FIGURAS.map((f) => [f.id, f.nombre])) as Record<FiguraId, string>;

/** Cifras de la primera auditoría (insumo). La revisión las ajusta y deja constancia en data/revision. */
export const PRIMERA_AUDITORIA = {
  original: 1575,
  incluidos: 505,
  excluidos: 1059,
  revisar: 7,
  duplicados: 4,
  steven: 118,
  propias: 37,
  terceros: 81,
};

/** Exportación completa de Brand24 (consulta ampliada). */
export const EXPORTACION_COMPLETA = {
  registros: 5216,
  idsUnicos: 5212,
  filasRepetidas: 4,
  idsNuevos: 3641,
  idsPrimeraAuditoria: 1571,
};
