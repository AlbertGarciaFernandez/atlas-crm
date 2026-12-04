# Atlas CRM — Navegación contextual

`react-ui/app/navigation.ts` agrupa las 25 rutas originales más `#/settings`. Sidebar, paleta y breadcrumb comparten clasificación y etiquetas.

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
| Settings | Apariencia, exportación, reinicio explícito de demo y restauración en copia separada |

- Breadcrumb de expediente: `Workspace / Travel Operations / Trips & itineraries / Orlando / Quotes`. Los destinos anteriores enlazan al Overview, listado o resumen del expediente; ruta activa con `aria-current`. Expedientes ausentes no se sustituyen por otro.
- Paleta (`Cmd/Ctrl+K`): buscar por nombre o área, flechas para enfocar resultados y Enter para abrir; Escape usa el cierre nativo. No apila un diálogo sobre otro ni modifica rutas o datos.
- En escritorio, Overview y los siete grupos principales están siempre disponibles. Solo se abre un grupo; la primera visita abre el de la ruta actual si corresponde. El carril compacto de 66 px conserva los nombres accesibles y las ayudas nativas al pasar el ratón; activar un grupo vuelve a mostrar los destinos con texto. Se guarda el ancho elegido en `localStorage`, de forma independiente de IndexedDB. El grupo abierto es contextual, no persistente.
- Hasta 650 px el menú se abre bajo la marca, sin heredar el modo compacto. Escape vuelve al disparador; al elegir un destino el foco pasa al contenido (o vuelve al disparador para el destino actual). Los hashes y el enlace de legacy siguen disponibles.
- Settings es un destino directo en sidebar, paleta y URL. La exportación y el reinicio dejan de figurar en el header; la restauración deja Overview. Se conserva el atajo de tema en el header. No hay rutas vacías para escenarios futuros.
- El reinicio conserva la transacción versionada existente. Antes de confirmarlo se indican las ediciones, investigación y adjuntos que se reemplazarán y cómo exportarlos. Sin snapshot legible no se permite exportar ni reiniciar; la restauración validada sigue escribiendo exclusivamente en su almacén separado.
