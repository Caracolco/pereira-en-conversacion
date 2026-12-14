const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

export function unescapeHtml(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m);
}

/** Mojibake típico de UTF-8 leído como Latin-1 («QuÃ©», «cÃ¡rdenas»). */
export function tieneMojibake(s: string): boolean {
  return /Ã[\u0080-¿]|Â[\u0080-¿]|ð\u009f|â\u0080|�/.test(s);
}

export function repararMojibake(s: string): string {
  if (!/[ÃÂð]/.test(s)) return s;
  try {
    const bytes = Uint8Array.from(Array.from(s, (c) => c.charCodeAt(0)));
    if (bytes.some((b) => b > 255)) return s;
    const out = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return out;
  } catch {
    return s;
  }
}

export function limpiar(s: string): string {
  return repararMojibake(unescapeHtml(s ?? '')).replace(/\s+/g, ' ').trim();
}

export function sinTildes(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '');
}
