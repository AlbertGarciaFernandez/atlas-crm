# Atlas CRM — Registro inicial de componentes

Inventario de partida para F1. Las decisiones propuestas no indican que el refactor esté implementado.

| Componente actual | Responsabilidad | Decisión y regresión a conservar |
|---|---|---|
| `react-ui/ui/layout.tsx` · `Heading`, `Panel`, `Field` | Semántica base, título enfocable y campo nativo | Reutilizar; migrar consumidores gradualmente. `ux-focus` protege foco de destino y `ux` protege enlaces contextuales. |
| `react-ui/ui/table.tsx` · `Table` | Tabla reutilizable de lectura | Conservar y ampliar según consumidores, sin perder encabezados y scroll interno. |
| `react-ui/file-tabs.tsx` · `FileTabs` | Pestañas de cliente/expediente | Mantener teclado y borradores antes de reagrupar paneles. `file-tabs` cubre deep links y Back/Forward. |
| `react-ui/main.tsx` · `QuickJump`, diálogo de proveedor, shell | Navegación, búsqueda de módulos, foco contextual | Reutilizar los contratos de `<dialog>` y navegación sin introducir un router nuevo. `ux` cubre paleta, Escape y proveedor. |
| `react-ui/customers.tsx` · `CustomerForm` | Alta y edición con validación de dominio vía `saveCustomer` | Primer piloto de diálogo; mantener el formulario y persistencia compartidos. `customer-details` y casos nuevos de foco, borrador y error. |
| `react-ui/inquiries.tsx` · `InquiryForm`, `InquiryActions` | Intake multiproducto, edición y conversión | Reutilizar fuera del formulario inline en Pipeline. `inquiry-inbox`, `inquiry`, `sales` y `demo-connected`. |
| `react-ui/composer.tsx` · `Composer`, `CommunicationList` | Preparar y registrar contacto local / historial | Conservar el compositor compartido y estados manuales; no crear otro. `customer-details`, `agency-automation`. |

**Regla de adopción:** usar el componente nativo o existente mientras cubra el patrón. Añadir una variante o dependencia solo con consumidor identificado y prueba del comportamiento compartido.
