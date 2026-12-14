export type FiguraId = 'steven' | 'toro' | 'valencia' | 'trejos' | 'grisales' | 'merheg';

/** Sentimiento general de la publicación tras la revisión. */
export type Sg = 'P' | 'N' | 'U' | 'M' | 'D';
/** Sentimiento dirigido a una persona concreta. */
export type Ss = 'p' | 'n' | 'u' | 'm' | 'd';
/** A quién o a qué se dirige la valoración. */
export type Obj = 'S' | 'F' | 'H' | 'A' | 'G' | 'C' | 'E' | 'I' | 'X';
export type TemaId = 'rec' | 'eco' | 'ges' | 'mov' | 'sal' | 'srv' | 'seg' | 'ele';
export type Plataforma = 'Facebook' | 'X' | 'TikTok' | 'Instagram' | 'Sitios web' | 'Audio y video';
export type Formato = 'Comentario' | 'Publicación' | 'Video' | 'Artículo';
export type Origen = 'manual-steven' | 'manual-propia' | 'manual-figura' | 'manual-contexto' | 'regla' | 'regla-reincluido' | 'regla-propia';
export type Flag = 'veeduria' | 'protesta';
export type SentimientoB24 = 'positivo' | 'negativo' | 'neutral' | 'vacio';

export interface Mencion {
  figura: FiguraId;
  variante: string;
  via: 'nombre' | 'cuenta' | 'nombre_pila' | 'apellido';
  confianza: 'alta' | 'media';
}

export interface Registro {
  /** Fila de la exportación original (1 = primer registro). */
  f: number;
  id: string;
  d: string;
  p: Plataforma;
  t: Formato;
  /** Solo cuentas institucionales, medios o la propia cuenta de Steven. */
  a: string | null;
  own: boolean;
  /** Publicación de la cuenta de otra figura del estudio (p. ej., el diputado Valencia). */
  pr?: FiguraId;
  /** Figuras nombradas en el propio texto. */
  dm: FiguraId[];
  /** Figuras del hilo en que se publica el registro (no cuentan como mención). */
  hilo: FiguraId[];
  sg: Sg;
  obj: Obj;
  ss?: Ss;
  sf?: Partial<Record<FiguraId, Ss>>;
  temas: TemaId[];
  b24: SentimientoB24;
  origen: Origen;
  /** Tema especial: queja de una veeduría o rumor de pagos a manifestantes (alegaciones, no hechos probados). */
  fl?: Flag;
}

export type EstadoAuditoria = 'incluido' | 'excluido' | 'revisar' | 'duplicado' | 'nuevo';

export interface FilaAuditoria {
  fila: number;
  id: string;
  fecha: string;
  plataforma: string;
  tipo: string;
  inicial: EstadoAuditoria;
  final: EstadoAuditoria;
  cambio: 'ninguno' | 'reincluido' | 'excluido_en_revision' | 'nueva';
  motivo: string;
}

export interface Evidencia {
  fila: number;
  id: string;
  fecha: string;
  plataforma: Plataforma;
  formato: Formato;
  autor: string;
  texto: string;
  contexto: string;
  url: string;
  sg: Sg;
  etiqueta: string;
  tono?: 'favorable' | 'critico' | 'neutral' | 'mixto';
}
