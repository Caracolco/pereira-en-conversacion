// @vitest-environment jsdom
/**
 * Informe ejecutivo: seis capítulos, cifras del texto = cifras de la base, lenguaje sin tecnicismos,
 * comentarios con enlace y navegación por botones, teclado y dirección (hash).
 */
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MotionGlobalConfig } from 'motion/react';
import { buildStory, diaLargo, REGISTROS } from '../src/report/story';
import Report, { CHAPTERS } from '../src/report/Report';
import { fmt } from '../src/lib/format';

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
  it('seis capítulos y siete pantallas como máximo', () => {
    expect(CHAPTERS.map((c) => c.label)).toEqual(['Portada', '¿Qué está pasando?', 'Steven Cárdenas', 'Las otras figuras', 'Los temas', 'Voces y hallazgos']);
    expect(pantallas.length).toBeLessThanOrEqual(7);
  });

  it('la navegación lateral lista los seis capítulos', () => {
    render(<Report />);
    const nav = screen.getByRole('navigation', { name: 'Capítulos' });
    for (const c of CHAPTERS) expect(nav.textContent).toContain(c.label);
  });

  it('cada pantalla se dibuja sin errores, con un titular y sin filtros globales ni tablas', () => {
    for (const h of pantallas) {
      const { unmount } = abrir(h);
      expect(document.querySelector('main section'), h).toBeTruthy();
      if (h !== '#/portada') expect(headline().length, h).toBeGreaterThan(15);
      expect(document.querySelectorAll('select, input, table'), h).toHaveLength(0);
      unmount();
    }
  });
});

describe('titulares en lenguaje sencillo', () => {
  it('Steven y los temas usan los titulares pedidos', () => {
    abrir('#/steven');
    expect(headline()).toBe('¿Qué opinan quienes mencionan a Steven?');
    cleanup();
    abrir('#/temas');
    expect(headline()).toBe('Estos son los temas que más se repiten cuando se habla de Pereira');
  });

  it('ninguna pantalla pública usa vocabulario técnico ni enlaza descargas de auditoría', () => {
    const prohibido = /atribuci[oó]n|contextual|reglas? l[eé]xic|auditor[ií]a|pipeline|validaci[oó]n|deduplic|depuraci[oó]n|taxonom|Brand24|Sentione|Power BI|homónim|clasificaci[oó]n autom/i;
    for (const h of pantallas) {
      const { unmount } = abrir(h);
      expect(document.body.textContent ?? '', h).not.toMatch(prohibido);
      expect(document.querySelectorAll('a[download]'), h).toHaveLength(0);
      unmount();
    }
  });

  it('cada pantalla cierra con una conclusión de dos frases como máximo', () => {
    for (const h of ['#/pereira', '#/steven', '#/figuras', '#/temas']) {
      const { unmount } = abrir(h);
      const conclusion = [...document.querySelectorAll('main p')].filter((p) => p.className.includes('text-navy-900') && p.className.includes('leading-relaxed')).pop();
      expect(conclusion, h).toBeTruthy();
      const frases = (conclusion!.textContent ?? '').split(/(?<=[.!?])\s+/).filter(Boolean);
      expect(frases.length, h).toBeLessThanOrEqual(2);
      unmount();
    }
  });
});

describe('cifras del texto = cifras de la base', () => {
  it('la portada muestra el total y las publicaciones de Steven o sobre él', () => {
    abrir('#/portada');
    expect(texto()).toContain(fmt(story.total));
    expect(texto()).toContain(fmt(story.steven.total));
    expect(texto()).toMatch(/15 de septiembre al 14 de diciembre de 2026/);
    expect(texto()).toMatch(/no es una encuesta ni mide intención de voto/i);
  });

  it('¿Qué está pasando?: cifra protagonista, semanas pico y su peso salen de la base', () => {
    abrir('#/pereira');
    const t = texto();
    expect(t).toContain(fmt(story.total));
    for (const p of story.peaks) expect(t).toContain(diaLargo(p.week));
    expect(story.peaks).toHaveLength(2);
    expect(t).toContain(`${Math.round(story.peaksShare)} %`);
    expect(story.weekly.reduce((a, w) => a + w.total, 0)).toBe(story.total);
  });

  it('Steven: cifras de terceros, propias y de cada tipo de opinión', () => {
    abrir('#/steven');
    const t = texto();
    expect(t).toContain(fmt(story.steven.third));
    expect(t).toContain(fmt(story.steven.own));
    for (const o of story.steven.opiniones) expect(t).toContain(fmt(o.n));
    expect(story.steven.opiniones.reduce((a, o) => a + o.n, 0)).toBe(story.steven.third);
    expect(t).toMatch(/no se cuentan como críticas a Steven/);
  });

  it('Las otras figuras: las seis figuras con sus menciones reales y sin ranking de favorabilidad', () => {
    abrir('#/figuras');
    const t = texto();
    expect(story.figures).toHaveLength(6);
    for (const f of story.figures) {
      expect(t).toContain(f.nombre);
      expect(f.n).toBe(REGISTROS.filter((r) => r.dm.includes(f.id) && !r.own && r.pr !== f.id).length);
    }
    expect(t).toMatch(/no cuánto apoyo tiene/);
    expect(t).not.toMatch(/favorabilidad|popularidad|encuesta|candidat[oa] inscrit/i);
  });

  it('Los temas: entre tres y cuatro asuntos, cada uno con su cifra y una frase', () => {
    abrir('#/temas');
    const t = texto();
    expect(story.topics.length).toBeGreaterThanOrEqual(3);
    expect(story.topics.length).toBeLessThanOrEqual(4);
    for (const tema of story.topics) {
      expect(t).toContain(fmt(tema.n));
      expect(t).toContain(tema.label);
      expect(tema.frase.length).toBeGreaterThan(20);
    }
    expect(t).toContain(`${Math.round(story.cityShare)} %`);
  });
});

describe('voces y hallazgos', () => {
  it('muestra entre cuatro y cinco comentarios reales con enlace, fecha, plataforma y contexto', () => {
    abrir('#/voces');
    expect(story.voces.length).toBeGreaterThanOrEqual(4);
    expect(story.voces.length).toBeLessThanOrEqual(5);
    const enlaces = [...document.querySelectorAll('main a[href^="https://"]')];
    expect(enlaces).toHaveLength(story.voces.length);
    for (const e of story.voces) {
      expect(texto()).toContain(e.texto.slice(0, 30));
      expect(enlaces.some((a) => a.getAttribute('href') === e.url), `fila ${e.fila}`).toBe(true);
    }
    for (const a of enlaces) {
      expect(a.getAttribute('target')).toBe('_blank');
      expect(a.getAttribute('rel')).toMatch(/noreferrer/);
    }
    expect(new Set(story.voces.map((e) => e.tono)).size).toBeGreaterThanOrEqual(3);
  });

  it('cinco hallazgos con cifras que coinciden con la base, y la nota de método breve', () => {
    abrir('#/voces/1');
    const t = texto();
    expect(story.hallazgos).toHaveLength(5);
    for (const h of story.hallazgos) {
      expect(t).toContain(h.title);
      expect(h.cifra + h.text).toMatch(/\d/);
    }
    expect(t).toContain(fmt(story.steven.total));
    expect(t).toContain(fmt(story.steven.opiniones[0].n));
    expect(t).toContain(fmt(story.steven.opiniones[1].n));
    expect(t).toMatch(/No es una encuesta ni mide intención de voto/);
    expect(t).not.toMatch(/ganar[áa]|probabilidad de ganar|votar[áa]n/i);
  });

  it('los hallazgos reconocen el límite de la muestra: audiencia de Steven', () => {
    const limite = story.hallazgos.at(-1)!;
    expect(limite.text).toMatch(/No mide a toda la ciudad ni la intención de voto/);
    const propios = REGISTROS.filter((r) => r.own || r.hilo.includes('steven')).length;
    expect(limite.cifra).toBe(`${Math.round((propios / story.total) * 100)} %`);
  });
});

describe('navegación', () => {
  it('abre en la portada y avanza con el botón siguiente y con las flechas', async () => {
    render(<Report />);
    expect(screen.getByRole('button', { name: 'Anterior' }).hasAttribute('disabled')).toBe(true);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Siguiente' })));
    expect(window.location.hash).toBe('#/pereira');
    await act(async () => fireEvent.keyDown(window, { key: 'ArrowRight' }));
    expect(window.location.hash).toBe('#/steven');
    await act(async () => fireEvent.keyDown(window, { key: 'ArrowLeft' }));
    expect(window.location.hash).toBe('#/pereira');
  });

  it('Inicio y Fin saltan a los extremos y el botón siguiente se desactiva en la última pantalla', async () => {
    render(<Report />);
    await act(async () => fireEvent.keyDown(window, { key: 'End' }));
    expect(window.location.hash).toBe('#/voces/1');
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
    abrir('#/temas');
    expect(screen.getByRole('navigation', { name: 'Capítulos' }).querySelector('[aria-current="step"]')?.textContent).toBe('Los temas');
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Las otras figuras' })));
    expect(window.location.hash).toBe('#/figuras');
  });

  it('un hash desconocido cae en la portada y un paso fuera de rango se acota', () => {
    abrir('#/inexistente');
    expect(document.querySelector('main section')?.getAttribute('aria-label')).toBe('Portada');
    cleanup();
    abrir('#/voces/9');
    expect(document.querySelector('main section')?.getAttribute('aria-label')).toBe('Voces y hallazgos: Hallazgos');
  });
});

describe('contenido que no debe aparecer', () => {
  it('ninguna pantalla muestra usuarios identificables', () => {
    for (const h of pantallas) {
      const { unmount } = abrir(h);
      const t = document.body.textContent ?? '';
      expect(t.replace(/@(Steven_Cardenas|usuario)/g, ''), h).not.toMatch(/@\w{3,}/);
      unmount();
    }
  });

  it('la base renderizada es la base derivada', () => {
    expect(story.total).toBe(REGISTROS.length);
  });
});
