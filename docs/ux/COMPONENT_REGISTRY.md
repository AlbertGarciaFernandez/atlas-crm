# Atlas CRM — Registro inicial de componentes

Inventario de partida para F1. Las decisiones propuestas no indican que el refactor esté implementado.

| Componente actual | Responsabilidad | Decisión y regresión a conservar |
|---|---|---|
| `react-ui/ui/layout.tsx` · `Heading`, `Panel`, `Field` | Semántica base, título enfocable y campo nativo | Reutilizar; migrar consumidores gradualmente. `ux-focus` protege foco de destino y `ux` protege enlaces contextuales. |
| `react-ui/ui/table.tsx` · `Table` | Tabla reutilizable de lectura | Conservar y ampliar según consumidores, sin perder encabezados y scroll interno. |
| `react-ui/file-tabs.tsx` · `FileTabs` | Pestañas de cliente/expediente | Mantener teclado y borradores antes de reagrupar paneles. `file-tabs` cubre deep links y Back/Forward. |
| `react-ui/main.tsx` · `QuickJump`, diálogo de proveedor, shell | Navegación, búsqueda de módulos, foco contextual | Reutilizar los contratos de `<dialog>` y navegación sin introducir un router nuevo. `ux` cubre paleta, Escape y proveedor. |
| `react-ui/customers.tsx` · `CustomerForm` | Alta y edición con validación de dominio vía `saveCustomer` | Alta en diálogo; edición en ficha. Conservan campos y persistencia compartidos. `customer-modal`, `customer-details` y `demo-connected`. |
| `react-ui/ui/form-dialog.tsx` · `FormDialog` | Apertura modal nativa, foco inicial y de retorno, revisión de descarte | Piloto en Customers. Reutilizar para operaciones breves; no convertir wizards en diálogos por defecto. Contrato en [patrones](INTERACTION_PATTERNS.md). |
| `react-ui/inquiries.tsx` · `InquiryForm`, `InquiryActions` | Intake multiproducto, edición y conversión | Reutilizar fuera del formulario inline en Pipeline. `inquiry-inbox`, `inquiry`, `sales` y `demo-connected`. |
| `react-ui/composer.tsx` · `Composer`, `CommunicationList` | Preparar y registrar contacto local / historial | Conservar el compositor compartido y estados manuales; no crear otro. `customer-details`, `agency-automation`. |
| `src/application/pipeline.ts` · `checkStageMove`, `changeStage`, `stageOptions` | Única entrada para cambiar la etapa de una consulta | No llamar a `moveLead` desde la UI. `tests/pipeline.test.mjs`, `sales`. |
| `react-ui/features/sales/StageSelect.tsx` · `StageSelect` | Camino de teclado para cambiar etapa | Compartido por tarjeta y tabla. `sales`. |
| `react-ui/features/sales/useStageDrag.ts` · `useStageDrag` | Arrastre a columna con Pointer Events | Llama al mismo `move`; agarre sin foco, Escape, sin movimiento optimista. `sales` (CRM-03). |
| `react-ui/features/inquiries/BriefFields.tsx` · `BriefFields`, `readBriefExtras` | Niños con edades y bloques por producto | Alta interna, edición y formulario del cliente. `intake`, `sales`, `inquiry`. |
| `src/intake.ts` · `submitIntake`, `contactMatches`, `normalizePhone` | Solicitud del cliente con revisión de duplicados | Nunca fusiona; reintento idempotente. `tests/intake.test.mjs`, `intake`. |
| `react-ui/features/trips/TripFileList.tsx` + `src/trip-status.ts` | Lista de expedientes con estado derivado | Estado calculado, no editable. `tests/trip-status.test.mjs`, `intake`. |
| `react-ui/features/trips/TripFileHeader.tsx` + `src/trip-status.ts#tripHeader` | Encabezado del expediente: estado derivado, saldo y alerta más urgente con enlace al panel | Misma regla que la lista y alertas compartidas (`deriveAlerts`); nada se guarda. Test de concordancia con la lista |
| `react-ui/features/trips/TripActivity.tsx` + `src/trip-activity.ts` | Actividad registrada del expediente, la más reciente primero, con enlace al panel | Solo marcas de tiempo guardadas; presupuestos y vencimientos no son eventos; un registro sin hora válida se omite |
| `react-ui/file-tabs.tsx` · `FileTab.group` | Grupos visibles en una sola tablist | Nombres, orden de teclado y deep links intactos; cada pestaña se describe por su grupo |
| `react-ui/features/settings/{DemoScenarios,ReplaceWorkspace}.tsx` + `src/{scenarios,scenario-stories}.ts` | Escenarios demo y reemplazo guiado | Solo comandos de dominio; vista previa sin escritura, copia ofrecida, una escritura versionada |
| `src/synthetic-pdf.ts` | PDF digital sintético y determinista para los escenarios | Síncrono, ASCII, una página; validado con pdf-lib y PDF.js |

**Regla de adopción:** usar el componente nativo o existente mientras cubra el patrón. Añadir una variante o dependencia solo con consumidor identificado y prueba del comportamiento compartido.

## Overview, finanzas y automatización

- `features/overview/Overview.tsx` + `src/agency-overview.ts`: cifras enlazadas y listas derivadas.
- `automation-center.tsx`: pestañas sobre `AgencyAutomation`, `Rules`, `CommunicationCenter`, `Campaigns` y `Audit` en modo `embedded`.
- `ui/drawer.tsx`: panel lateral modal de un registro. `ui/stored-state.ts`: filtros y orden por pestaña.
- `agency-calendar.tsx` + `src/calendar-range.ts`: calendario mes, semana y día.
- `app/screens.tsx`: cada pantalla se carga al visitarla y el resto en reposo.
- `quote-drawer.tsx` + `src/proposal-compare.ts`: detalle, versiones y comparación de presupuestos.
- `suggested-actions.tsx` + `src/copilot-suggestions.ts`: acciones sugeridas con evidencia.
- `rule-wizard.tsx`: alta y edición de reglas de cobro en tres pasos.
- `src/supplier-filters.ts`: filtros de proveedores por marca, producto, mercado y comisión.
- `.link-button` (acción con aspecto de enlace), `.segmented` (filtro de etapa), `.cell-note` (segunda línea de celda).
