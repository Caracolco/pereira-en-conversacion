import type { FiguraId, Mencion } from './types';
import { limpiar } from './text';

export interface Contexto {
  /** El registro cuelga de un hilo o video de la figura (p. ej., una entrevista suya). */
  hiloDe?: FiguraId[];
  autor?: string;
  url?: string;
}

const PATRONES: Record<FiguraId, { nombre: RegExp; cuenta?: RegExp; apellido?: RegExp; pila?: RegExp }> = {
  steven: {
    nombre: /\b[eE]?st(?:e|i)ven\s+c[aá]rdenas\b/i,
    cuenta: /steven_?cardenas|somosstevencardenas|stevencardenas1?\b/i,
    apellido: /\b(?:(?:doctor|doc\.?|dr\.?|sr\.?|se[nñ]or)\s+)?c[aá]rdenas\b/i,
    pila: /\b[eE]?st(?:e|i)ven\b/i,
  },
  toro: { nombre: /\bcristian\s+(?:\w+\s+)?toro\b(?:\s+calle)?|\btoro\s+calle\b/i },
  valencia: { nombre: /\bjuan\s+carlos\s+valencia\b(?!\s+grisales)(?:\s+montoya)?/i },
  trejos: { nombre: /\b(?:jorge\s+)?mario\s+trejos\b/i },
  grisales: { nombre: /\bpaola(?:\s+andrea)?\s+grisales\b/i },
  merheg: { nombre: /\bhabib\s+merhe[gj]\b/i },
};

/** «Steven Gallego», «Steven Pérez»: otra persona que comparte nombre de pila. */
const OTRO_STEVEN = /\b[Ee]?[Ss](?:te|ti)ven\s+(?!C[aá]rdenas|c[aá]rdenas|Gracias|Muchas|Cu[eé]nt|Ojal[aá]|Usted|Ud\b|Tienes?|Siga|Vamos|Feliz|Pero|Por\b|Para|Buen|Mil\b|Como|Cuando|Qu[eé]\b|Ya\b|Si\b|No\b|Yo\b|Te\b|Le\b|Me\b|Es\b|Eres|Excelente|Gran)\p{Lu}\p{Ll}+/u;
/** Texto donde «Steven»/«Stiven» sigue a otro nombre propio completo (p. ej., «Steven Gerrard»). */
const FUTBOLISTAS = /\bsteven\s+(gerrard|bergwijn|seagal|spielberg|universe)\b/i;

export const FIGURAS_ORDEN: FiguraId[] = ['steven', 'toro', 'valencia', 'trejos', 'grisales', 'merheg'];

/**
 * Atribución de nombres. Reglas (la exportación de Brand24 NO se usa para atribuir):
 *  1. Nombre completo o variante ortográfica → mención directa (alta).
 *  2. Cuenta o usuario de la figura → mención directa (alta).
 *  3. Solo el nombre de pila (o «Doctor Cárdenas») cuenta únicamente en un hilo de esa figura (media).
 *  4. Nunca se atribuye por palabras clave ni por el contexto heredado del hilo.
 */
export function detectarMenciones(textoOriginal: string, ctx: Contexto = {}): Mencion[] {
  const texto = limpiar(textoOriginal);
  const out: Mencion[] = [];
  for (const figura of FIGURAS_ORDEN) {
    const p = PATRONES[figura];
    const m = texto.match(p.nombre);
    if (m) {
      out.push({ figura, variante: m[0], via: 'nombre', confianza: 'alta' });
      continue;
    }
    const huellaCuenta = p.cuenta && (p.cuenta.test(texto) || p.cuenta.test(ctx.autor ?? ''));
    if (huellaCuenta && p.cuenta) {
      const mm = (texto.match(p.cuenta) ?? (ctx.autor ?? '').match(p.cuenta))!;
      out.push({ figura, variante: mm[0], via: 'cuenta', confianza: 'alta' });
      continue;
    }
    if (ctx.hiloDe?.includes(figura)) {
      if (p.apellido) {
        const a = texto.match(p.apellido);
        if (a) { out.push({ figura, variante: a[0], via: 'apellido', confianza: 'media' }); continue; }
      }
      if (p.pila && figura === 'steven' && !OTRO_STEVEN.test(texto) && !FUTBOLISTAS.test(texto)) {
        const n = texto.match(p.pila);
        if (n) out.push({ figura, variante: n[0], via: 'nombre_pila', confianza: 'media' });
      }
    }
  }
  return out;
}

export function nombresDirectos(textoOriginal: string, ctx: Contexto = {}): FiguraId[] {
  return detectarMenciones(textoOriginal, ctx).map((m) => m.figura);
}

/** Cuentas propias de Steven Cárdenas (X, TikTok, Instagram, Facebook). */
export function esCuentaPropiaSteven(autor: string, plataforma: string): boolean {
  // Se decide por el autor: la URL de un comentario apunta al video o hilo de Steven, no a quien comenta.
  const a = limpiar(autor).toLowerCase();
  if (/(^|[\s@(])(steven_?cardenas|somosstevencardenas|stevencardenas1?)(\)|$|\s)/.test(a)) return true;
  if (plataforma === 'Facebook' && /^steven c[aá]rdenas$/.test(a)) return true;
  return false;
}

/** Cuentas propias de las otras figuras del estudio (publicaciones de ellas mismas, no menciones de terceros). */
export function figuraPropia(autor: string): FiguraId | undefined {
  const a = limpiar(autor).toLowerCase();
  if (/jvalenciamontoy|^juan carlos valencia montoya/.test(a)) return 'valencia';
  if (/cristiantorocalle/.test(a)) return 'toro';
  return undefined;
}

/** El registro cuelga de una publicación o video de la cuenta de Steven. */
export function esHiloDeSteven(url: string, contextoHilo: string): boolean {
  return /somosstevencardenas|steven_cardenas|stevencardenas1/i.test(url ?? '') || /steven|stiven|c[aá]rdenas/i.test(contextoHilo ?? '');
}

export const MEDIO_O_INSTITUCION =
  /alcald[ií]a|gobernaci[oó]n|noticias|diario|radio|canal|\btv\b|informa|veedur|eje en l[ií]nea|la patria|infobae|caracol|rcn|peri[oó]dic|gq|unoa|unidad investigativa|camino al voto|tutogol|deporpereira|concejo|nacion|ultima hora|última hora|sinsentido|blog|dos puntos/i;

/** Solo se conservan autores que son medios, instituciones o la cuenta de Steven. Los ciudadanos quedan anónimos. */
export function autorPublico(autor: string, propia: boolean): string | null {
  const a = limpiar(autor).replace(/�/g, 'á');
  if (!a) return null;
  if (propia) return 'Steven Cárdenas';
  if (a.startsWith('@')) return null;
  return MEDIO_O_INSTITUCION.test(a) ? a : null;
}

// ---------- Homónimos y búsquedas ajenas ----------
const SENALES_FUERA = /\b(machala|ecuador|el oro|guayaquil|quito|guatemala|m[eé]xico|michoac[aá]n|jalisco|cjng|sinaloa|tijuana|cdmx|per[uú]|lima|espa[nñ]a|madrid|brasil|buenos aires|argentina|bolivia|chile)\b/i;
const SENALES_LOCALES = /\b(pereira|risaralda|eje cafetero|dosquebradas|santa rosa de cabal|colombia|mauricio salazar|alcald[ií]a de pereira)\b/i;
const OTRO_MUNICIPIO = /\b(dosquebradas|soledad|cartago|manizales|armenia|medell[ií]n)\b/i;

export interface Homonimo { homonimo: boolean; motivo: string }

/**
 * Marca un texto como homónimo si trae señales de otro país o municipio sin vínculo con Pereira (Colombia).
 * El país etiquetado por Brand24 no es fiable (hay textos de Pereira, Colombia, con «ec»): solo se usan señales del propio texto.
 */
export function evaluarHomonimia(textoOriginal: string): Homonimo {
  const t = limpiar(textoOriginal);
  const fuera = SENALES_FUERA.exec(t)?.[0];
  const local = SENALES_LOCALES.test(t.replace(/pereira,?\s*ecuador/i, ''));
  if (/pereira[^.]{0,40}(ecuador|machala)|machala[^.]{0,40}pereira/i.test(t)) return { homonimo: true, motivo: 'Pereira de Machala (Ecuador)' };
  if (fuera && !local) return { homonimo: true, motivo: `Señal territorial ajena: ${fuera}` };
  if (!SENALES_LOCALES.test(t) && OTRO_MUNICIPIO.test(t)) return { homonimo: true, motivo: 'Otro municipio colombiano' };
  return { homonimo: false, motivo: '' };
}
