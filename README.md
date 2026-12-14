# Pereira en Conversación

Informe ejecutivo interactivo de escucha social sobre **Steven Cárdenas** y la conversación pública alrededor de la elección a la Alcaldía de Pereira de 2027. Período analizado: 15 de septiembre a 14 de diciembre de 2026.

Publicado en: https://caracolco.github.io/pereira-en-conversacion/

Es una **muestra de conversación digital** capturada con Brand24. No mide audiencias, no representa a la población de Pereira, no estima intención de voto ni probabilidad de ganar, y no es una encuesta.

## Cómo se construyó la base (documentación interna)

El informe público no explica estos pasos; quedan aquí y en `data/` para quien necesite auditarlos.

1. **Insumos** (no se versionan; están en `data/fuente/`, ignorados por git): la exportación completa de Brand24 `STEVEN_CARDENAS_from202609150000_to202612142359` (5.216 registros, 5.212 IDs únicos, 4 filas con ID repetido, 3.641 IDs nuevos frente a la primera), la primera exportación auditada (1.575), su base depurada (505) y el libro de Excel con sentimientos propuestos. Su integridad se comprueba con `data/fuente.sha256`.
2. **Primera auditoría, verificada desde el origen**: 1.575 registros; 505 pertinentes; 1.059 excluidos; 7 pendientes; 4 duplicados adicionales; 118 atribuidos a Steven = 37 publicaciones propias + 81 menciones directas de terceros. `npm run data` falla si alguna cifra, de ésta o de la exportación completa, no coincide.
3. **Pertinencia** (`data/revision/pertinencia.tsv`, por ID): los IDs ya auditados conservan su decisión (con 39 reincorporados y 24 excluidos tras revisión); los 3.641 nuevos se evaluaron uno a uno con reglas explícitas y tablas manuales: cuentas propias, homónimos (p. ej. «Juan Carlos Valencia Grisales», un caso criminal sin relación), territorios ajenos (Machala/Ecuador, México, Guatemala), otros municipios, spam y reacciones breves sin contenido. Base final: **3.446** registros (2.919 de los nuevos). Los 7 pendientes de la primera ronda siguen fuera. Las tablas de la primera ronda están en `data/revision/primera_ronda/`.
4. **Atribución de nombres** (`src/lib/attribution.ts`): solo por el texto. Nombre completo, variantes («Stiven», «Estiven») o cuentas propias cuentan como mención directa; el nombre de pila o «Doctor Cárdenas» solo en un hilo de Steven; nunca por palabras clave ni por contexto heredado. «Steven Gallego» y «Diana Grisales» no coinciden.
5. **Sentimiento** (`data/revision/revision.tsv`, generado por `data/revision/generar_revision.py`): no se copia el de Brand24. Las 203 menciones de terceros a Steven se leyeron una a una (sentimiento dirigido a él, distinto de las críticas a la Alcaldía, el Gobierno o la ciudad), igual que las menciones de otras figuras y las evidencias. El resto de los comentarios se clasificó con reglas léxicas (columna `origen`) y **no se muestra** en el informe. Una denuncia de una veeduría o un rumor se marca como alegación, no como hecho probado.
6. **Figuras**: Steven Cárdenas, Cristian Toro, Juan Carlos Valencia, Jorge Mario Trejos, Paola Andrea Grisales y Habib Merheg. Ser nombrado no equivale a una candidatura inscrita; la cobertura de la búsqueda es desigual y la comparación es descriptiva, sin ranking.
7. **Límite de la muestra**: tres de cada cuatro publicaciones están en las cuentas de Steven o en los comentarios a sus publicaciones. El informe lo dice en sus hallazgos.
8. **Trazabilidad**: `data/auditoria/auditoria.csv` (una fila por registro de la exportación, sin texto ni autor) y `data/auditoria/resumen_interno.json`. No se publican en el sitio.

## Privacidad

- Los originales de Brand24 **no** están en el repositorio.
- `src/data/registros.json` no contiene textos ni autores ciudadanos; solo medios, instituciones y las cuentas de Steven y de otras figuras.
- Las cinco voces citan el texto literal (los recortes se marcan con «[…]»), con menciones de terceros enmascaradas y sin enlaces dentro del texto; cada una conserva el enlace público a la publicación original.
- El sitio no ofrece descargas de auditoría.
- Las pruebas revisan que no queden correos, teléfonos ni credenciales.

## Desarrollo

```bash
npm ci
npm run dev        # servidor local
npm test           # pruebas (las de data/fuente se omiten si no están los originales)
npm run build      # tsc + vite build
npm run data       # reconstruye src/data y data/auditoria desde data/fuente
```

Pruebas: deduplicación, atribución de nombres, exclusión de homónimos, clasificación de sentimientos, concordancia entre cifras y textos, renderizado y navegación (`tests/`).

Stack: Vite, React, TypeScript, Tailwind, motion. Despliegue con GitHub Actions y GitHub Pages (`.github/workflows/deploy.yml`).
