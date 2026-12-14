# Pereira en Conversación

Informe ejecutivo interactivo de escucha social sobre **Steven Cárdenas** y la conversación pública alrededor de la elección a la Alcaldía de Pereira de 2027. Período analizado: 15 de septiembre a 14 de diciembre de 2026.

Publicado en: https://caracolco.github.io/pereira-en-conversacion/

Es una **muestra de conversación digital** capturada con Brand24. No mide audiencias, no representa a la población de Pereira, no estima intención de voto ni probabilidad de ganar, y no es una encuesta.

## Cómo se construyó la base

1. **Insumos** (no se versionan; están en `data/fuente/`, ignorados por git): exportación de Brand24 con auditoría (1.575 registros), base depurada (505) y libro de Excel con sentimientos propuestos. Su integridad se comprueba con `data/fuente.sha256`.
2. **Primera auditoría, verificada desde el origen**: 1.575 registros; 505 pertinentes; 1.059 excluidos; 7 pendientes; 4 duplicados adicionales (IDs repetidos); 118 atribuidos a Steven = 37 publicaciones propias + 81 menciones directas de terceros. El script falla si alguna cifra no coincide.
3. **Revisión de pertinencia** (`data/revision/pertinencia.tsv`): 39 registros reincorporados y 17 excluidos, cada uno con motivo (p. ej., publicaciones propias de Steven excluidas por la búsqueda, homónimos y noticias de otros lugares). Base final: **527**. Los 7 pendientes siguen fuera.
4. **Atribución de nombres** (`src/lib/attribution.ts`): solo por el texto. Nombre completo, variantes («Stiven») o cuentas propias cuentan como mención directa; el nombre de pila o «Doctor Cárdenas» solo en un hilo de Steven; nunca por palabras clave ni por el contexto heredado. «Steven Gallego» y «Diana Grisales» no coinciden.
5. **Homónimos**: la etiqueta de país de Brand24 no es fiable, así que se usan señales territoriales del propio texto (Machala/Ecuador, México, Guatemala, otros municipios). Las decisiones de la auditoría prevalecen.
6. **Sentimiento** (`data/revision/revision.tsv`, generado por `data/revision/generar_revision.py`): no se copia el de Brand24. Cada registro lleva sentimiento general, **a quién va dirigido** (Steven, otra figura, Alcaldía, Gobierno, ciudad, debate electoral, informativo, indeterminado) y, si menciona a Steven, el sentimiento hacia él. Las evidencias y las menciones de las figuras se revisaron una a una; el resto de los comentarios de contexto se clasificó con reglas léxicas auditables (columna `origen`). Una queja por la reconstrucción no es crítica a Steven; una denuncia de una veeduría o un rumor se marca como **alegación**, no como hecho probado.
7. **Figuras**: Steven Cárdenas, Cristian Toro, Juan Carlos Valencia, Jorge Mario Trejos, Paola Andrea Grisales y Habib Merheg. Ser nombrado no equivale a una candidatura inscrita; la cobertura de la búsqueda es desigual y la comparación es descriptiva, sin ranking de favorabilidad.

## Privacidad

- Los originales de Brand24 **no** están en el repositorio.
- `src/data/registros.json` no contiene textos ni autores ciudadanos; solo medios, instituciones y la cuenta de Steven.
- Las 8 evidencias citan el texto literal, con menciones de terceros enmascaradas (`@usuario`) y sin enlaces dentro del texto; cada una conserva el enlace público a la publicación original para consultar la fuente.
- `public/data/auditoria.csv` (descargable en el informe) trae la trazabilidad por registro sin texto ni autor; solo conserva el enlace de los registros finalmente incluidos.
- Las pruebas revisan que no queden correos, teléfonos ni credenciales.

## Desarrollo

```bash
npm ci
npm run dev        # servidor local
npm test           # pruebas (las de data/fuente se omiten si no están los originales)
npm run build      # tsc + vite build
npm run data       # reconstruye src/data y public/data desde data/fuente
```

Pruebas: deduplicación, atribución de nombres, exclusión de homónimos, clasificación de sentimientos, concordancia entre cifras y textos, renderizado y navegación (`tests/`).

Stack: Vite, React, TypeScript, Tailwind, motion. Despliegue con GitHub Actions y GitHub Pages (`.github/workflows/deploy.yml`).
