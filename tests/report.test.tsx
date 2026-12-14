// @vitest-environment jsdom
/**
 * Informe ejecutivo: estructura de seis capítulos, cifras del texto = cifras de la base,
 * evidencias con enlace y navegación por botones, teclado y dirección (hash).
 */
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MotionGlobalConfig } from 'motion/react';
import { buildStory, EVIDENCIAS, REGISTROS } from '../src/report/story';
import Report, { CHAPTERS } from '../src/report/Report';
import { fmt } from '../src/lib/format';
import { FIGURAS } from '../src/lib/config';

const story = buildStory();

beforeAll(() => {
  MotionGlobalConfig.skipAnimations = true;
});
afterEach(() => {
  cleanup();
  window.location.hash = '';
});

const abrir = (hash: string) => {
  window.location.hash = hash;
  return render(<Report />);
};
const headline = () => screen.getByRole('heading', { level: 2 }).textContent ?? '';
const texto = () => document.querySelector('main')?.textContent ?? '';
const pantallas = CHAPTERS.flatMap((c) => c.steps.map((_, k) => `#/${c.id}${k ? `/${k}` : ''}`));

describe('estructura', () => {
  it('seis capítulos con los nombres pedidos', () => {
    expect(CHAPTERS.map((c) => c.label)).toEqual([
      'Portada',
      'La conversación',
      'Steven Cárdenas',
      'Las otras figuras',
      '¿De qué habla Pereira?',
      'Voces ciudadanas y conclusiones',
    ]);
  });

  it('la navegación lateral lista los seis capítulos', () => {
    render(<Report />);
    const nav = screen.getByRole('navigation', { name: 'Capítulos' });
    for (const c of CHAPTERS) expect(nav.textContent).toContain(c.label);
  });

  it('cada pantalla se dibuja sin errores, con un titular y sin filtros globales', () => {
    for (const h of pantallas) {
      const { unmount } = abrir(h);
      expect(document.querySelector('main section'), h).toBeTruthy();
      if (h !== '#/portada') expect(headline().length, h).toBeGreaterThan(15);
      expect(document.querySelectorAll('select, input[type="search"], input[type="checkbox"]'), h).toHaveLength(0);
      unmount();
    }
  });
});

describe('cifras del texto = cifras de la base', () => {
  it('la portada muestra el total analizado y el período', () => {
    abrir('#/portada');
    expect(texto()).toContain(fmt(story.total));
    expect(document.body.textContent).toMatch(/Pereira en Conversación/);
  });

  it('el capítulo de Steven cita sus propias publicaciones y las menciones de terceros', () => {
    abrir('#/steven');
    const t = texto();
    expect(t).toContain(String(story.steven.own));
    expect(t).toContain(String(story.steven.third));
    expect(t).toContain(String(story.steven.total));
  });

  it('Steven: la pantalla de sentimiento nombra la cifra de terceros y aclara que la crítica a la ciudad no es crítica a él', () => {
    abrir('#/steven/1');
    expect(texto()).toContain(String(story.steven.third));
    expect(texto()).toMatch(/ciudad|reconstrucci/i);
  });

  it('las otras figuras: mencionan las seis, con las menciones directas reales', () => {
    abrir('#/figuras');
    const t = texto();
    for (const f of story.figures.filter((x) => x.id !== 'steven')) {
      const info = FIGURAS.find((i) => i.id === f.id)!;
      expect(t, info.nombre).toContain(info.nombre);
    }
    for (const f of story.figures) expect(t).toContain(String(f.direct));
  });

  it('las otras figuras: no hay ranking ni afirmaciones de candidatura inscrita', () => {
    for (const h of ['#/figuras', '#/figuras/1']) {
      const { unmount } = abrir(h);
      const t = texto();
      expect(t).not.toMatch(/candidat[oa] (confirmad|inscrit)[oa]\b(?!.*(sin|no))/i);
      expect(t.replace(/No es un ranking\./, '')).not.toMatch(/ranking|favorit|mejor posicionad|ganar[áa]/i);
      if (h === '#/figuras') expect(t).toMatch(/No es un ranking/);
      unmount();
    }
    abrir('#/figuras/1');
    expect(headline()).toMatch(/ninguna candidatura inscrita verificada/);
    expect(texto()).toMatch(/Diana Cristina Grisales|no se cuentan/);
  });

  it('¿De qué habla Pereira?: el tema líder y su cifra salen de la base', () => {
    abrir('#/ciudad');
    const top = story.topics.filter((t) => t.id !== 'ele').sort((a, b) => b.n - a.n)[0];
    expect(texto()).toContain(String(top.n));
  });

  it('la pantalla de tono muestra negativos por revisión y por Brand24, distintos entre sí', () => {
    abrir('#/voces');
    expect(headline()).toContain(String(story.sentiment.revision.N));
    expect(headline()).toContain(String(story.sentiment.brand24.negativo));
  });
});

describe('voces y conclusiones', () => {
  it('muestra entre seis y nueve comentarios reales con enlace, fecha, plataforma y contexto', () => {
    abrir('#/voces/1');
    const cards = [...document.querySelectorAll('article')];
    expect(cards.length).toBe(EVIDENCIAS.length);
    expect(cards.length).toBeGreaterThanOrEqual(6);
    expect(cards.length).toBeLessThanOrEqual(9);
    for (const [i, c] of cards.entries()) {
      const link = c.querySelector('a[href^="https://"]');
      expect(link?.getAttribute('target'), `tarjeta ${i}`).toBe('_blank');
      expect(link?.getAttribute('rel')).toMatch(/noreferrer/);
      expect(c.textContent).toContain(EVIDENCIAS[i].plataforma);
      expect(c.textContent).toMatch(/\d{1,2} de \w+|\d{1,2}\/\d{1,2}|\d{4}/);
      expect(c.textContent).toContain(EVIDENCIAS[i].texto.slice(0, 30));
    }
    expect(headline()).toMatch(/Ocho voces/);
    expect(EVIDENCIAS).toHaveLength(8);
  });

  it('«Ver contexto» abre el detalle y Escape lo cierra sin cambiar de pantalla', async () => {
    abrir('#/voces/1');
    await act(async () => fireEvent.click(screen.getAllByRole('button', { name: 'Ver contexto' })[0]));
    const dialog = screen.getByRole('dialog');
    expect(dialog.textContent).toContain(EVIDENCIAS[0].texto.slice(0, 30));
    await act(async () => fireEvent.keyDown(window, { key: 'ArrowRight' }));
    expect(window.location.hash).toBe('#/voces/1');
    await act(async () => fireEvent.keyDown(window, { key: 'Escape' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('cierra con cinco conclusiones como máximo y enlaza la auditoría descargable', () => {
    abrir('#/voces/2');
    expect(headline()).toMatch(/conclusiones/i);
    expect(story.conclusions.length).toBeLessThanOrEqual(5);
    for (const c of story.conclusions) expect(texto()).toContain(c.title);
    const audit = [...document.querySelectorAll('a[download]')];
    expect(audit.length).toBeGreaterThan(0);
    expect(audit[0].getAttribute('href')).toMatch(/data\/auditoria\.csv$/);
  });

  it('señala límites de la muestra y no infiere intención de voto', () => {
    abrir('#/voces/2');
    const t = texto();
    expect(t).toMatch(/no (mide|representa|permite)|límite/i);
    expect(t).toMatch(/no mide intención de voto, probabilidad de ganar ni representa a la población/);
    expect(t.replace(/no mide intención de voto, probabilidad de ganar/, '')).not.toMatch(/ganar[áa]|probabilidad de ganar|intención de voto de los/i);
  });
});

describe('navegación', () => {
  it('abre en la portada y avanza con el botón siguiente y con las flechas', async () => {
    render(<Report />);
    expect(screen.getByRole('button', { name: 'Anterior' }).hasAttribute('disabled')).toBe(true);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Siguiente' })));
    expect(window.location.hash).toBe('#/conversacion');
    await act(async () => fireEvent.keyDown(window, { key: 'ArrowRight' }));
    expect(window.location.hash).toBe('#/steven');
    await act(async () => fireEvent.keyDown(window, { key: 'ArrowRight' }));
    expect(window.location.hash).toBe('#/steven/1');
    await act(async () => fireEvent.keyDown(window, { key: 'ArrowRight' }));
    expect(window.location.hash).toBe('#/figuras');
    await act(async () => fireEvent.keyDown(window, { key: 'ArrowLeft' }));
    expect(window.location.hash).toBe('#/steven/1');
  });

  it('Inicio y Fin saltan a los extremos y el botón siguiente se desactiva en la última pantalla', async () => {
    render(<Report />);
    await act(async () => fireEvent.keyDown(window, { key: 'End' }));
    expect(window.location.hash).toBe('#/voces/2');
    expect(screen.getByRole('button', { name: 'Siguiente' }).hasAttribute('disabled')).toBe(true);
    await act(async () => fireEvent.keyDown(window, { key: 'Home' }));
    expect(window.location.hash).toBe('#/portada');
  });

  it('recorre todas las pantallas en orden con el teclado, sin saltos', async () => {
    render(<Report />);
    const vistos = [window.location.hash || '#/portada'];
    for (let i = 1; i < pantallas.length; i++) {
      await act(async () => fireEvent.keyDown(window, { key: 'ArrowRight' }));
      vistos.push(window.location.hash);
    }
    expect(vistos).toEqual(pantallas);
  });

  it('el menú lateral cambia de capítulo y respeta el hash directo', async () => {
    abrir('#/ciudad/1');
    expect(screen.getByRole('navigation', { name: 'Capítulos' }).querySelector('[aria-current="step"]')?.textContent).toBe('¿De qué habla Pereira?');
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Las otras figuras' })));
    expect(window.location.hash).toBe('#/figuras');
  });

  it('un hash desconocido cae en la portada y un paso fuera de rango se acota', () => {
    abrir('#/inexistente');
    expect(document.querySelector('main section')?.getAttribute('aria-label')).toBe('Portada');
    cleanup();
    abrir('#/steven/9');
    expect(document.querySelector('main section')?.getAttribute('aria-label')).toBe('Steven Cárdenas: Sentimiento hacia él');
  });
});

describe('contenido que no debe aparecer', () => {
  it('ninguna pantalla muestra totales brutos de otras búsquedas ni textos de usuarios identificables', () => {
    for (const h of pantallas) {
      const { unmount } = abrir(h);
      const t = document.body.textContent ?? '';
      expect(t, h).not.toMatch(/Sentione|Power BI/i);
      // Solo puede verse la cuenta pública de Steven dentro de las citas; ningún otro usuario.
      expect(t.replace(/@(Steven_Cardenas|usuario)/g, ''), h).not.toMatch(/@\w{3,}/);
      unmount();
    }
  });

  it('la base renderizada es la base derivada', () => {
    expect(story.total).toBe(REGISTROS.length);
  });
});
