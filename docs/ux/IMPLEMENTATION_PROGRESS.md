# Atlas CRM — Progreso de refinamiento

| Bloque | Estado | Evidencia y límites |
|---|---|---|
| F0 · AUD-01–04 | Baseline reproducible, auditoría con pendientes manuales | `cfb37ca`, `feat/ux-refinement`; 180 unit, 79 E2E, tipos/build/artefacto OK; 184 capturas de rutas y tres de estados. [Hallazgos](UX_UI_AUDIT.md), [capturas](VISUAL_QA.md). CI remoto no comprobado por CLI sin credenciales. |
| F1 · DS-01 / UX-03 | Corrección de contorno verificada; resto de F1 abierto | `e2e/ux-focus.spec.mjs` reprodujo el marco de ancho completo antes de la corrección. Después: 180 unit, 81 E2E, tipos/build/artefacto OK; comparación de escritorio/móvil y ambos temas en [QA](VISUAL_QA.md). Sin cambios en el router o los datos. |
| F1 · DS-02/03 | Piloto de alta en Customers verificado | Directorio primero, alta con el formulario compartido, foco inicial/de retorno, revisión de descarte, duplicados y escritura obsoleta. 180 unit, 85 E2E, tipos/build/artefacto OK; ocho capturas. [Patrones y límite de Back/Forward](INTERACTION_PATTERNS.md). |
| F1 · DS-01 | Paleta compartida verificada | Superficies, campos, etiquetas, foco y error en ambos temas; [tokens activos y alcance](DESIGN_SYSTEM.md). |
| F2 · NAV-02 | Breadcrumb y paleta verificados | Expediente y panel enlazados, Back preservado, búsqueda por área y teclado. [Mapa](NAVIGATION_ARCHITECTURE.md). |
| F2 · NAV-01 | Sidebar agrupada | Vista inicial reducida, sección activa, preferencia compacta, menú móvil y Escape. Tests de dominio/navegación conservan sus aserciones; el helper abre los grupos reales. [Mapa](NAVIGATION_ARCHITECTURE.md). |
| Antes de NAV-03 | Refactor del shell y controles de código | `main.tsx` solo monta React. App, despacho de vistas, navegación, sesión IndexedDB y header quedan separados. ESLint y Prettier en CI, sin reformatear módulos no relacionados. |
| Antes de NAV-03 | Estándar común en UI y dominio | Prettier cubre `react-ui/` y `src/`; ESLint exige el mismo control de código no usado en ambos. El formato no sustituye la separación de responsabilidades: dividir vistas complejas en su bloque funcional, con pruebas de regresión. |
| F2 · NAV-03 | Settings operativo | Apariencia, exportación, reinicio confirmado y restauración separada fuera de Overview. Tests de Settings, cancelación, datos ilegibles y concurrencia. Carga de escenarios nuevos permanece en F4. |
| F3 · Pipeline inicial | Tablero visible y alta bajo demanda | `NewInquiryDialog` reutiliza el formulario del CRM; `OpportunityCard` y `SalesAnalytics` separan presentación de operaciones. Prueba de alta multiproducto, validación, conservación del borrador y recarga. Sin cambios en las reglas de transición. |
| F3 · Siguiente | Transiciones y drag & drop | Caracterizar los caminos a Proposal y Won, compartir el comando con teclado y añadir arrastre sin saltarse las validaciones. |
| F4–F7 | Pendientes | Ver [plan](UX_REFINEMENT_PLAN.md). |

Sin dependencias nuevas de ejecución. ESLint, TypeScript ESLint, React Hooks y Prettier son dependencias de desarrollo. No se tocó `main`, la rama de referencia ni datos locales del usuario. Sin push, merge, despliegue ni publicación.
