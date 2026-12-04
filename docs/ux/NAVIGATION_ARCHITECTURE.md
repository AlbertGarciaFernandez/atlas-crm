# Atlas CRM — Navegación contextual

`react-ui/app/navigation.ts` registra la agrupación de las 25 rutas actuales. Es la clasificación que consume la paleta y el breadcrumb; **no** añade rutas ni reorganiza todavía la barra lateral.

| Área | Destinos existentes |
|---|---|
| Home | Overview |
| Sales & CRM | Customers, Inquiry inbox, Sales pipeline, Proposals, Archived inquiries |
| Travel Operations | Trips & itineraries, Bookings & payments, Agency calendar, Traveler portal |
| Commercial Intelligence | Supplier intelligence, Pricing & commissions, Commercial workflow |
| Finance | Commission ledger; cobros siguen accesibles desde Bookings & payments |
| Communication & Marketing | Communication center, Campaign drafts |
| Automation | Tasks & follow-up, Alerts & deadlines, Agency automation, Automation builder, Workflow engine, Payment reminders |
| Intelligence | Atlas Copilot, Business intelligence, Document intelligence |

- Breadcrumb de expediente: `Workspace / Travel Operations / Trips & itineraries / Orlando / Quotes`. Los destinos anteriores enlazan al Overview, listado o resumen del expediente; ruta activa con `aria-current`. Expedientes ausentes no se sustituyen por otro.
- Paleta (`Cmd/Ctrl+K`): buscar por nombre o área, flechas para enfocar resultados y Enter para abrir; Escape usa el cierre nativo. No apila un diálogo sobre otro ni modifica rutas o datos.
- Siguiente incremento: sidebar por áreas, colapso, preferencias y cierre/foco móvil; luego Settings y traslado de exportación/reset. Mantener compatibilidad con los hashes y enlaces contextuales existentes.
