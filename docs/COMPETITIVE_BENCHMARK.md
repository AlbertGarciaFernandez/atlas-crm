# Atlas CRM — Referencias competitivas, producto y UX

Documento complementario del [prompt maestro de auditoría](CRM_MASTER_PLAN.md). Alcance exclusivo: demo pública independiente de Atlas CRM. Las referencias son objetivos de investigación; no todas las capacidades enumeradas están verificadas. No son dependencias obligatorias ni autorizaciones para conectar cuentas o contratar servicios.

## 1. Referencias turísticas principales

### TASS — Operativa de agencia
- Web de referencia: https://tass.itintegraltech.com/landing/es
- Demo: https://tass.itintegraltech.com/demo
- Evidencia disponible en el repo: [TASS_PARITY.md](TASS_PARITY.md).

Referencia funcional prioritaria: dashboard, captación, pipeline, expedientes, fichas de clientes, propuestas con alternativas, reservas, servicios, cuotas, cobros, comisiones, alertas, archivo/recuperación, automatizaciones, agentes, portal y guías/biblioteca.

Revisa los doce recorridos de la investigación original. El archivo completo (10 documentos y 14 capturas) se utilizará solo si el usuario lo facilita en un entorno autorizado, nunca se incorpora al repo público. El informe registró superficies observadas pero no escrituras de negocio de extremo a extremo verificadas; no confundas presencia de UI con resultado real.

### Travefy — Propuestas, itinerarios y experiencia del viajero
- https://travefy.com/
- Documentación de referencia: https://intercom.help/travefy/en

Investiga itinerary builder, travel proposal builder, biblioteca reutilizable, plantillas, vuelos/hoteles/cruceros, formularios, colaboración, experiencia móvil, portal, aceptación, integraciones y organización del trabajo. Evalúa qué mecanismos evitan que el agente reconstruya cada viaje desde cero. Traduce patrones a componentes y flujos locales de Atlas; no afirmes soporte de una integración sin evidencia.

### MOGU — Digitalización comercial
- https://moguplatform.com/

Investiga CRM turístico, propuestas, presupuestos, venta, comunicaciones, documentación, cobros, experiencia digital y aplicaciones de IA. Comprueba especialmente el alcance real de proveedores, comisiones e integraciones antes de incorporarlas al backlog. Objetivo: modelo de datos conectado, no añadir pantallas por imitación.

### Destinno — Propuestas premium y personalización
- https://destinno.com/
- Página de referencia: https://destinno.com/es/software-agencias-de-viajes/

Investiga propuestas visuales/interactivas, presupuestos, itinerarios, identidad corporativa, plantillas, biblioteca, traducción asistida, seguimiento, conversión, espacio digital del viajero, exportación y transformación de documentación de proveedores. Verifica qué está disponible. Evalúa cómo mejorar Client Pack, PDF, alternativas y guías sin servicios externos de pago.

### Concierge Radar — Asistencia inteligente al agente
- https://conciergeradar.com/
- Páginas de referencia: https://conciergeradar.com/funciones y https://conciergeradar.com/como-funciona

Investiga asistente contextual, borradores, cotizaciones con IA, catálogo de proveedores, comisiones, separación de coste interno/precio de venta, propuestas por WhatsApp, recordatorios, seguimiento, guías, captación, procesamiento documental y MCP. Confirma la existencia y alcance real de cada capacidad; no presupongas acceso a herramientas internas. Identifica qué corresponde a TypeScript determinista y qué se beneficia de IA opcional.

### Voyatier — Identidad pendiente de verificar
Nombre recuperado de la planificación anterior como posible referencia de propuestas e itinerarios interactivos. Antes de citarlo, verifica nombre comercial, sitio oficial e identidad inequívoca. No asumas que es otra marca similar. Si no se puede identificar de forma fiable, deja como pendiente y continúa. No inventes URL ni funcionalidades.

## 2. Referencias complementarias (no competidores turísticos auditados)

| Producto | URL | Patrones a estudiar para Atlas |
|---|---|---|
| Linear | https://linear.app/ | Navegación contextual, tareas, estados, filtros, atajos, command palette, velocidad, actividad |
| HubSpot | https://www.hubspot.com/ | Fichas y relaciones entre entidades, pipeline, comunicaciones, propiedades, segmentación y automatizaciones |
| Notion | https://www.notion.com/ | Bloques, plantillas, bibliotecas, múltiples vistas, itinerarios y guías reutilizables |
| Stripe Dashboard | https://stripe.com/ | Claridad financiera, estados de pago, reembolsos, referencias, historial y trazabilidad |
| Moneybird | https://www.moneybird.com/ | Facturación y conciliación, extractos, documentación e historial; solo referencia de producto en esta demo |
| n8n | https://n8n.io/ | Triggers, condiciones, acciones, ejecución, logs, errores, reintentos y automatizaciones visuales proporcionadas |

No introducir dependencias ni conectores para imitar estas herramientas. Un editor visual completo o un sistema de contabilidad general no es requisito P0. Mantén las operaciones locales deterministas y los contratos externos fuera de alcance.

## 3. Método de benchmarking para Codex / Claude

Antes de cerrar la auditoría:
1. Consulta sitios y documentación oficial accesibles; verifica nombres y URLs de referencia, que pueden haber cambiado.
2. Examina demos públicas y pantallas sin modificar registros, crear cuentas, iniciar pruebas de pago ni superar autenticación. Si una sección requiere acceso que no tienes, decláralo.
3. Identifica recorridos reales, navegación, relaciones, formularios, tablas, filtros, componentes, estados, errores, publicación, permisos visibles y automatizaciones.
4. Distingue evidencia oficial anunciada, comportamiento observado, funcionamiento comprobado, inferencia y propuesta de diseño. No infieras arquitectura interna a partir de pantallas.
5. Registra URL, fecha de consulta, versión si consta, sección y evidencia específica. Si no puedes navegar, utiliza documentación disponible y marca no verificado; no inventes fuentes ni capacidades.
6. Contrasta cada patrón contra el código actual de Atlas CRM, no contra el CRM privado. Comprueba rutas, símbolos, tests y brechas. No consideres TASS ni otras plataformas fuente de verdad de nuestras reglas comerciales.
7. Clasifica cada oportunidad: reutilizar componente existente, adaptar, consolidar, desarrollar uno nuevo, aplazar o descartar. Justifica por impacto en la operativa y complejidad.
8. No copiar código, assets, marcas, textos ni identidad visual propietaria. No almacenar documentación restringida, credenciales ni datos de terceros en GitHub.

## 4. Entregables de investigación

Escribe los resultados en docs/audit/BENCHMARK_RESULTS.md, UX_REFERENCES.md, PRODUCT_DIFFERENTIATION.md y enlázalos desde la auditoría y roadmap. Este documento es el brief, no una matriz de capacidades verificadas ya terminada.

### Matriz competitiva

Una fila por funcionalidad con columnas:
- Módulo / flujo.
- TASS.
- Travefy.
- MOGU.
- Destinno.
- Concierge Radar.
- Voyatier (solo si se identifica).
- Atlas CRM demo (estado real, evidencia de código y pruebas).
- Brecha y oportunidad.
- Fuente y fecha.
- Nivel de evidencia (anunciado / observado / verificado / no confirmado).
- Prioridad P0–P3 y alcance (local, futuro externo, descartado).

Cobertura mínima: dashboard, clientes, solicitudes multiproducto, pipeline, expediente, catálogo de proveedores, productos y acuerdos, comisión neta y cotización, propuestas y alternativas, reservas/servicios, cuotas/pagos/reembolsos, comisión/liquidación, itinerario, documento/OCR, portal/publicación, guía, comunicaciones, alertas/calendario, automatizaciones, campañas, asistente y BI.

### Matriz por componente

Patrón de interfaz | referencia | problema resuelto | componente actual de Atlas (ruta/símbolo) | mejora propuesta | reutilizar/refactorizar/nuevo/descartar | coste y prioridad | pruebas.

Evalúa navegación, dashboard, vistas por entidad, tabs, fichas, tablas, búsqueda/filtros, timeline, formularios, alternativas, recibos, comisiones, guías, publicación, errores, estados vacíos y mobile. Traslada decisiones justificadas al COMPONENT_REGISTRY.md y DESIGN_SYSTEM.md.

## 5. Diferenciación estratégica

No construir una copia de ningún competidor. La combinación que queremos investigar:
- TASS: profundidad operativa y expedientes conectados.
- Travefy: itinerarios, reutilización y experiencia del viajero.
- MOGU: digitalización comercial.
- Destinno: propuestas premium.
- Concierge Radar: asistencia contextual.
- Linear/HubSpot/Notion: navegación, relaciones, modularidad.
- Stripe/Moneybird: claridad financiera y trazabilidad.
- n8n: automatización comprensible y revisable.

Diferenciadores propios de Atlas CRM:
- Supplier Intelligence orientado a España, con incertidumbre y fuentes explícitas.
- Comparación de cotizaciones, base comisionable y rentabilidad verificable.
- Especialización en cruceros, Disney y Universal y ofertas multiproducto.
- Expediente como centro de operaciones, sin pérdida de contexto.
- Document Intelligence con evidencia literal y revisión humana.
- Copilot conectado a herramientas tipadas y motores deterministas.
- Client Pack local, guías y publicaciones seleccionadas, diseño Atlas.
- Automatizaciones y métricas conectadas a los datos del CRM, sin costes externos por defecto.

Prioriza la utilidad para el agente y una demo que se pueda ejecutar y probar. No amplíes alcance por paridad superficial. No presentes un portal local, cobro registrado, borrador, mensaje abierto o confirmación revisada como servicio remoto real.

## 6. Restricción final

El objetivo es enriquecer la auditoría y el plan del repositorio `atlas-crm`. No acceder a ni modificar Atlas by Albert privado, conectar servicios, migrar a Supabase, publicar Sites o activar IA de pago. Entregar evidencia, propuestas y prioridades antes de implementar.
