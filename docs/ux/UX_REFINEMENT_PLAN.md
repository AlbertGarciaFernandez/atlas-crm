# Atlas CRM — Plan UX en ejecución

Producto local React + IndexedDB. No sustituir contratos de dominio, no introducir backend ni reescribir legacy. Referencia inicial: `cfb37ca`; auditado en [UX_UI_AUDIT.md](UX_UI_AUDIT.md) y [VISUAL_QA.md](VISUAL_QA.md). Seguimiento: [IMPLEMENTATION_PROGRESS.md](IMPLEMENTATION_PROGRESS.md).

| Fase | Entrega concreta | Gate |
|---|---|---|
| F0 | Inventario, baseline estática/CSP y auditoría visual/funcional. | Preservar el antes y distinguir pruebas observadas de revisión secundaria pendiente. |
| F1 | Focus y tipografía del encabezado → tokens → modal compartido piloto en Customers → demás primitivas según consumidores. | Foco visible por teclado, formulario protegido, ambos temas, documentación `DESIGN_SYSTEM`, `COMPONENT_REGISTRY` e `INTERACTION_PATTERNS`. |
| F2 | Sidebar agrupada/colapsable, breadcrumbs, navegación móvil, paleta y Settings. | Compatibilidad de las 25 rutas y destinos contextuales; `NAVIGATION_ARCHITECTURE`. |
| F3 | Directorio e intake reutilizable, Kanban compacto, tabla, DnD y comandos compartidos. | Transición inválida/stale no cambia persistencia; teclado y movimiento válido después de recarga. Ver UX-04 antes de implementar drag. |
| F4 | Cinco escenarios en Settings, 12 historias sintéticas conectadas, fecha/versionado, PDF descargable, backup y confirmación. | Preservar 134 candidatos públicos, desconocido≠cero, no duplicar ni pisar ediciones automáticamente; `DEMO_DATA_SPEC`. |
| F5 | Refinar Overview, Suppliers, Expedientes, Propuestas, Finanzas, Calendario, Automatización, Copilot, Entrega. | KPIs enlazan al conjunto de registros, finanzas y automatización reflejan operaciones locales reales. |
| F6 | Responsive, a11y y rendimiento, completar revisión manual y de dispositivos. | Evidencia comparada por tamaño/tema, teclado, lector, movimiento y CSP; `RESPONSIVE_ACCESSIBILITY`. |
| F7 | Suite completa, verificación visual y guion de demo. | Cero bloqueos funcionales, límites explicitados; sin publicación ni merge. |

Los datos siguen la ruta UI → dominio → commit local versionado. Los defectos de UX no se corrigen reduciendo validaciones. No inferir aceptación de reservas legacy, publicar acuerdos privados, sumar alternativas excluyentes ni confundir una simulación con envío. La fase se cierra con pruebas, capturas y evidencia enlazada.
