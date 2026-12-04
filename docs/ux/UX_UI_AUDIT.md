# Atlas CRM — Auditoría UX/UI inicial

**Referencia:** `cfb37ca9962b982021aaaf20f9f0792207e2d3dc`, comprobada contra la rama remota `feat/connected-agency-workspace`. Trabajo en `feat/ux-refinement`, worktree hermano aislado. No se pudo consultar el estado de CI del PR 2 con `gh` sin autenticar; los resultados de abajo son locales.

## Método y alcance verificado

- Build de `/`, `/react/` y `/legacy.html` con Node 22.23.1 / npm 10.9.8. Playwright 1.56.1 y Chromium 141.0.7390.37, CSP real servida por `scripts/serve-e2e.py`, origen loopback y contextos nuevos con datos sintéticos. No se utilizó perfil de trabajo ni se abrió ningún canal externo de la app.
- Se recorrieron 25 rutas React y 12 subpaneles de Orlando, rutas de error y variantes responsive. 184 capturas de rutas/tamaños más tres estados interactivos (menú móvil en ambos temas y paleta). Se inspeccionaron directamente Overview, Pipeline y builder en móvil oscuro. Sin errores/avisos de consola ni violaciones CSP en los recorridos de captura; no se detectó desborde **de página** en las superficies muestreadas, lo cual no valida la usabilidad de cada scroll interno.
- **Base automática:** 180 tests de dominio y 79 E2E pasan; typecheck, build y artifact check pasan. JS 1.471.368 B (+6,8 %), CSS 28.932 B (+3,6 %), worker 1.271.915 B (sin cambio), frente a los presupuestos vigentes.
- La cobertura funcional descrita es la ejercitada por E2E, no un CRUD manual exhaustivo. Pendiente completar revisión humana de interacciones secundarias/contraste por módulo, VoiceOver o NVDA y tacto físico. No se certifica WCAG ni compatibilidad en un host de Sites.

## Hallazgos y criterios

| ID | Gravedad | Evidencia y efecto | Solución y prueba |
|---|---|---|---|
| UX-01 | P1 | 25 botones de módulos desplegados en escritorio (más enlace legacy), con etiquetas técnicas repartidas entre Workspace, Intelligence y Automation. Propuestas quedan lejos del pipeline; tres superficies de automatización más recordatorios. En móvil el menú sí cierra al ir a Pipeline. | Agrupar por tareas, desplegar solo grupo activo, preservar hash y paleta; comprobar todos los destinos y enlaces antiguos. |
| UX-02 | P1 | A 1440×900, alta inline comienza en y≈505 y el buscador del tablero en y≈1223. No se ve el tablero en el primer viewport. Cuatro oportunidades iniciales en New y cuatro columnas vacías; las tarjetas tienen varios controles de edición visibles y solo el select cambia de fase. | Mostrar el tablero al entrar, alta bajo demanda, detalle contextual y drag/menú con el mismo comando después de resolver UX-04. |
| UX-03 | P2 | Arranque directo: `document.activeElement` es el `H1`, `:focus-visible` verdadero, outline RGB(199,121,19) de 3 px. El efecto de navegación enfoca el título; al ser un bloque, la regla global dibuja un marco de ancho completo. Navegación con clic y Back tras clic no lo dibujaron; Enter sí. Paleta con Escape devuelve el foco al disparador. | En títulos de destino conservar foco/lectura y limitar visualmente el anillo al texto. Control, skip link, pestaña y destino exacto conservan su propio indicador. Prueba E2E de arranque y navegación por teclado. |
| UX-04 | P1 (riesgo de dominio) | `react-ui/sales.tsx` invoca `moveLead` desde su selector; ese contrato permite compatibilidad legacy que no consulta el registro de aceptación. `acceptAndBook` en cambio registra pareja exacta de revisión/reserva. Los E2E actuales verifican reserva válida y propuesta sin enlace, no cubren todos los candidatos históricos a Won. | Caracterizar los dos caminos; no trasladar la llamada directa a DnD sin distinguir una aceptación válida de una reserva preexistente. |
| UX-05 | P1 | Datos de arranque: cuatro clientes, cuatro viajes, 134 nombres públicos, 7.800 € pendientes; la agenda de arranque, campaña, comisión y ejecución aplicada pueden estar vacías. Loader actual aditivo, no selector de escenarios. | Generador versionado y coherente con fecha civil; añadir simulaciones reales y escenarios sin sobreescribir automáticamente. |
| UX-06 | P1 | Enlace directo a expediente móvil enfoca su contexto y puede desplazar header/menú fuera de la vista. En Quotes a 390 px solo se ven las primeras pestañas en la captura inicial; el resto depende del scroll del tablist. | Garantizar acceso visible al contexto, a la pestaña seleccionada y al resto con touch/teclado; no eliminar la navegación accesible ni el destino exacto. |
| UX-07 | P2 | `Heading`, `Panel`, `Field` y `Table` ya existen, pero algunos dominios replican la estructura de encabezado o formulario. Dashboard usa hero comercial, bloque de muestra, métricas y administración en el mismo nivel. | Componentizar con pilotos y mover administración a Settings. Documentar fórmulas, empty states y drill-down a registros. |
| UX-08 | P0 condicional (seguridad de datos, no pérdida observada) | `Reset demo` llega desde el header con solo «Reset all local demo data?». Exportación y restauración en copia ya funcionan; el aviso de reset no orienta a exportar ni detalla registros/adjuntos. | Ninguna carga de escenario hasta disponer de resumen de impacto, exportación ofrecida, confirmación y escritura versionada atómica. Añadir negativos de cancelación, pestaña obsoleta y fallo de persistencia. |

No se reprodujo bloqueo P0 en la suite y rutas actuales. UX-08 es una puerta de salida para el rediseño destructivo, no un fallo de persistencia observado.

## Inventario por trabajo

| Rutas hash visitadas | Resultado visible y operaciones cubiertas por E2E existente |
|---|---|
| `overview`, `customers`, `inquiries`, `sales`, `archive` | Carga de panorámica, perfiles, formularios inline y tablero. `customer-details`, `inquiry-inbox`, `inquiry`, `sales`, `archive`: edición, multiproducto, conversión, filtrado, propuesta inválida, archivo/reactivación. |
| `tasks`, `alerts`, `calendar` | Listas/agenda; fecha de arranque, filtros vacíos. `followup`, `services-alerts`, `ux`: tareas, avisos y enlaces exactos al origen. |
| `communications`, `campaigns` | Historial/compositor manual y borradores sin envío. La preparación multi-entidad está cubierta por `agency-automation`/`customer-details`; campaña: revisar manualmente el flujo de consentimiento y vacío. |
| `trips`, `bookings`, `portal` | Expediente y once paneles adicionales (`travelers`, `sourcing`, `quotes`, `reservations`, `itinerary`, `documents`, `commissions`, `guide`, `publication`, `copilot`, `activity`), pagos y portal local. `file-tabs`, `reservation`, `attachments`, `journeys`, `client-experience`, `demo-delivery` cubren contexto, cambios, snapshot y descargas. |
| `suppliers`, `pricing`, `commercial`, `proposals` | Catálogo, filtros y precio, comparación y registro de propuestas. `react`, `commercial-rules`, `sourcing`, `research-import`, `offer-alternatives` y `demo-connected` recorren alta de términos sintéticos, validación, cotización y conversión. |
| `analytics`, `commission-ledger` | BI con registros explicados, ledger vacío en seed. `sales` y `commission-ledger` verifican cálculo e independencia contable respecto de cobros. |
| `documents`, `copilot` | Intake local y asistente con herramientas. `pdf-intake`, `react-commercial`, `trip-copilot` y `react-copilot`: extracción literal, revisión, contexto y ausencia de escrituras del asistente. |
| `agency-automation`, `rules`, `automation`, `reminders` | Varias superficies para reglas/historial/simulación. `agency-automation`, `react-commercial`, `workspace`, `polish`: reglas, revisión y ejecuciones existentes. No hay scheduler. |

Además `#/unknown` y `#/trips/t999/overview` presentan mensajes explícitos. El camino de escritura sigue `change` en `main.tsx` → `saveWorkspace` en `react-ui/workspace.ts` → revisión esperada en `demo/store.mjs`. `workspace-concurrency`, `workspace-integrity` y `local-export` verifican aislamiento, rechazo de escritura obsoleta o inválida y restauración separada. No se cambia ese contrato con ajustes visuales.

## Referencias consultadas

Consulta pública 2026-12-04; inspiración de interacción, no paridad certificada ni prueba de operaciones externas.

- Documentación oficial accesible: [Pipedrive Pipeline](https://support.pipedrive.com/en/article/pipeline-view) para etapas; [Notion views](https://www.notion.com/help/views-filters-and-sorts) para compartir datos entre vistas; [n8n executions](https://docs.n8n.io/workflows/executions/) para separar configuración de resultado; [Stripe balance](https://docs.stripe.com/reports/balance) y [Moneybird](https://www.moneybird.com/) para claridad de saldo/traza.
- Orientación de producto, sin auditar operaciones: [Travefy Help](https://intercom.help/travefy/en/), [MOGU](https://moguplatform.com/), [Destinno](https://destinno.com/es/software-agencias-de-viajes/), [Concierge Radar](https://conciergeradar.com/funciones), [TASS](https://tass.itintegraltech.com/landing/es). Aplicación propuesta: entregables de viajero bien separados de la vista de agente; contexto y evidencia en Copilot; expediente conectado. Complementar TASS con [la matriz local](../TASS_PARITY.md), no con el repositorio privado.
- Las URL de ayuda probadas inicialmente para Linear, Attio, HubSpot y Monday devolvieron 404. Usar sus patrones como hipótesis del brief hasta contrastar documentación vigente; no se atribuyen comportamientos específicos verificados.

Evidencia y reproducción: [VISUAL_QA.md](VISUAL_QA.md). Secuencia y próximos gates: [UX_REFINEMENT_PLAN.md](UX_REFINEMENT_PLAN.md).
