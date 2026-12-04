# Atlas CRM — Prompt maestro de auditoría, arquitectura y planificación

Fecha de referencia: 3 de diciembre de 2026.
Estado: instrucciones para una auditoría y un plan de desarrollo, no una auditoría ya completada.
Documento complementario: [Referencias competitivas y UX](COMPETITIVE_BENCHMARK.md).

## 1. Objetivo y alcance vinculante

Actúa como Principal Software Engineer, arquitecto de software, Product Owner y especialista en UX de SaaS para agencias de viajes.

Trabaja exclusivamente sobre **Atlas CRM**, el repositorio público independiente:
https://github.com/AlbertGarciaFernandez/atlas-crm

Rama de referencia: `feat/connected-agency-workspace`.
PR: https://github.com/AlbertGarciaFernandez/atlas-crm/pull/2
Commit de referencia al redactar este documento: `057b2f9c3b6d7ea1d76c78f1d1743f345c868263`.

Comprueba la rama, el HEAD y el estado del PR antes de trabajar. No presupongas que main contiene todos los cambios. **No audites, modifiques ni migres el repositorio privado de Atlas by Albert.** No necesitas acceso a él. El alcance es exclusivamente la demo funcional independiente que estamos preparando, incluyendo su futura presentación en Sites o alojamiento estático.

Atlas CRM es un sistema especializado en cruceros, Disney y Universal, viajes combinados, grandes viajes personalizados, alojamientos, actividades y viajes en grupo. Queremos una herramienta integral que conecte captación, venta, operación, experiencia del viajero y rentabilidad, no una colección de pantallas inconexas.

Conserva el nombre Atlas CRM y su identidad visual. Atlas Travel OS es una visión funcional, no una instrucción para renombrar o crear otro proyecto.

### Restricciones no negociables

- Primero auditar y planificar; **no implementar ni modificar el código en esta primera fase**. Solo generar documentación de auditoría en este repo. Si el usuario está en modo Plan, devuelve los resultados sin escribir archivos hasta que autorice la escritura.
- No reconstruir la aplicación, copiar indiscriminadamente código, eliminar funcionalidades ni crear una arquitectura paralela.
- No fusionar PR, cambiar ramas ajenas, sobrescribir trabajo local, desplegar ni publicar Sites sin autorización.
- Mantener React, TypeScript, IndexedDB y el despliegue estático como base. No introducir Supabase, Next.js, bases de datos remotas, autenticación de producción ni infraestructura del CRM privado. Las capacidades que requieran backend se documentan como futuras o fuera del alcance de la demo.
- No activar servicios externos, APIs de pago ni enviar mensajes, realizar reservas o ejecutar cobros reales.
- Datos de clientes, viajeros, reservas, pagos y acuerdos de ejemplo exclusivamente sintéticos. No publicar datos personales, condiciones comerciales privadas, credenciales, listas privadas de registros, archivos originales de investigación ni fuentes restringidas.
- Catálogo público limitado a campos explícitamente autorizados. Importaciones comerciales privadas permanecen en el navegador; nunca incorporarlas al bundle, fixtures, logs públicos, screenshots, documentos de planificación ni repositorio.
- Cálculos, estados, reglas y automatizaciones deben utilizar motores deterministas tipados. IA opcional solo cuando aporte valor; desactivada por defecto. No confundir una acción local con un resultado externo.
- Distinguir hechos comprobados, documentación histórica, hipótesis y propuestas. No marcar funcionalidades como completas por existir un botón.

## 2. Fuentes para la auditoría

Lee AGENTS.md si existe, README.md, package.json, tsconfig*, scripts de build, .github/workflows, docs/IMPLEMENTATION_PLAN.md, docs/LOCAL_DEMO.md, docs/CONNECTED_WORKSPACE.md, docs/PUBLIC_RESEARCH.md, docs/TASS_PARITY.md y docs/AI_PROVIDER.md, además de cualquier documentación vigente descubierta en el repositorio.

La investigación original de TASS contiene 10 documentos, 14 capturas y 12 recorridos documentados (15 superficies de menú y un formulario público). Si el usuario aporta localmente el archivo autorizado, examínalo sin añadirlo a Git. Si no está disponible, utiliza docs/TASS_PARITY.md y declara la limitación: no inventes su contenido ni presentes una observación como una operación externa comprobada. El propio informe indica que no se verificaron escrituras de negocio completas en TASS.

Consulta el documento [COMPETITIVE_BENCHMARK.md](COMPETITIVE_BENCHMARK.md) para las referencias de producto. No confundas las herramientas de referencia con dependencias obligatorias.

La documentación antigua refleja distintas etapas del proyecto: comprueba las afirmaciones contra el código actual y los resultados de CI, no las trates como verdad vigente si han quedado desactualizadas.

## 3. Fase 0: auditoría antes de diseñar

Inspecciona git status, HEAD, worktrees, historial, PR, estructura completa, dependencias, instrucciones, build, tests y scripts. Revisa las versiones reales de Node, React, TypeScript, esbuild, pdf-lib, PDF.js y Playwright. No instales ni actualices dependencias solo para hacer una auditoría.

Construye un inventario con estado por funcionalidad:
- Implementada y probada.
- Implementada sin evidencia suficiente.
- Parcial o defectuosa.
- Duplicada entre interfaz React y legacy.
- Diseñada y pendiente.
- Fuera del alcance de la demo / requiere backend o integración.

Para cada una cita archivos, símbolos, tests, rutas y evidencia concreta. Recorre UI → validación → motor → transacción IndexedDB → recarga → errores. Ejecuta las comprobaciones locales que estén disponibles sin alterar el workspace del usuario; registra comandos, versiones, resultados, fallos y limitaciones. Si no puedes ejecutar una prueba, no afirmes que pasó.

Audita:
- Organización de src/, react-ui/, demo/, scripts/, server/, tests/, e2e/ y docs/.
- Tipos de dominio y contratos, dependencias entre módulos, funciones puras, separación UI/negocio, adaptadores y duplicación.
- Persistencia IndexedDB, schema version, inicialización, datos opcionales, normalización, migraciones locales, integridad referencial, transacciones, errores, reset y recuperación.
- Flujo de datos React, formularios, estado, efectos, renders, componentes extensos, acoplamientos, navegación y accesibilidad.
- Compatibilidad estática, rutas relativas, workers PDF, CSP, descargas, imágenes locales, IndexedDB en origen de Sites, modo claro/oscuro y móvil.
- Precisión monetaria, reglas comerciales, variantes, límites de importación, trazabilidad, aislamiento por expediente y exposición pública de assets.
- Seguridad de importaciones, documentos, URLs, HTML/PDF exportado, blobs, datos en memoria y local storage.
- Dependencias, reproducibilidad del build, CI, tamaño de bundle, rendimiento y regresiones.

## 4. Inventario funcional de partida y objetivo

Los siguientes puntos combinan entregas documentadas de la demo con objetivos pendientes. No son certificaciones de la revisión actual: contrástalos con el código. Mantén todas las capacidades útiles y evita ampliar el alcance sin justificación.

| Dominio | Base local documentada a verificar | Objetivo pendiente o mejora a evaluar |
|---|---|---|
| Dashboard / BI | Indicadores, pipeline, importes de reservas, cobros y estimaciones; rendimiento por proveedor | Drill-down, métricas consistentes por fecha, destino y producto, previsión de cobros, tiempos de conversión |
| Clientes y viajeros | Perfil editable, contacto, país/idioma, origen, estado, preferencias, notas, consentimiento, etiquetas, duplicados revisados, acompañantes reutilizables | Mejor resolución de duplicados sin fusionar automáticamente; historial; fichas y filtros consistentes |
| Solicitudes | Bandeja manual, filtros por producto/estado/origen, fechas, presupuesto, pax, salida, preferencias y productos combinados | Formulario condicional por producto, flexibilidad, asignación local, seguimiento y edición; captación web real fuera de alcance |
| Pipeline | Oportunidades, transiciones, presupuestos, archivo/reactivación | Próxima acción, historial de cambios, motivos, filtros y navegación consistente |
| Expedientes | Pestañas, cliente y viajes relacionados, resumen, tareas, servicios y contexto | Encabezado consolidado, estados detallados, identificadores, timeline y acciones contextuales; evitar una página interminable |
| Supplier Intelligence | 134 candidatos públicos, importación local autorizada de 143 registros (incluye 9 recursos), marcas, categorías, investigación, acuerdos y evidencias | Mejor catálogo de productos y relaciones marca/proveedor/destino; renovación, promociones, términos y búsqueda; verificar datos y evitar duplicados |
| Motor comercial | Comparación de 2–5 cotizaciones revisadas, cálculo en céntimos, base comisionable, reparto, reglas por mercado/marca/producto/fecha, precedencia, ambigüedad y condiciones | Reglas más completas, excepciones, evidencia, monedas si se justifica, ranking explicable y adecuación al cliente |
| Presupuestos | Partidas, presets, alternativas excluyentes, versiones, validez, inclusiones/exclusiones, aprobación y conversión local | Descuentos/tasas explícitos, revisión integral, consistencia de versiones, exportaciones profesionales, simulación clara de aceptación |
| Reservas | Reserva local desde propuesta, proveedor, localizador, pagos y aceptación registrada | Modificación, cancelación, penalizaciones, cambios, reembolsos y referencias sin perder histórico |
| Servicios | Vuelos, hoteles, cruceros, entradas, traslados, seguros, actividades; estados, referencias y fecha límite | Campos específicos por tipo, viajeros asociados, relación con reservas, itinerario, documentos y costes |
| Pagos | Señal, 1/2/4/6/12 cuotas, vencimientos, cobros parciales, referencias e idempotencia | Cuotas personalizadas, cambios de vencimiento, devoluciones, justificantes, conciliación con extractos sintéticos |
| Comisiones | Estimada, confirmada con evidencia, cobros parciales y saldo | Fecha prevista, extractos, liquidaciones, ajustes, conciliación, distinción de ingreso y fondos del cliente |
| Itinerario | Edición día a día, hora local, ubicación, transporte, notas, enlace a mapa | Ordenación, servicios vinculados, estados sugerido/planificado/confirmado, plantillas, mejor experiencia móvil |
| Document Intelligence | TXT/PDF digital local, evidencia literal por campo, confirmación revisada de servicios, adjuntos PDF/TXT | OCR local opcional, clasificación, layouts variados, campos extraídos, conflictos, trazabilidad y control de tamaños |
| Portal / Client pack | Snapshot local revisado, selección de contenido/adjuntos, versiones y revocación local, HTML y PDF A4 con portada opcional | Mejor preview, aceptación simulada claramente, coherencia entre exportaciones; portal remoto seguro queda fuera de alcance |
| Guías de destino | Entradas manuales con categoría, fuente, fecha y lugar, publicables en pack | Plantillas, biblioteca reutilizable, recomendaciones asistidas solo con evidencia, mapas y exportación |
| Comunicaciones | Histórico, plantillas ES/EN, enlaces mailto/WhatsApp/teléfono, borradores | Cola local, contexto, diferenciación entre preparado, abierto, enviado y entregado; envío/sync real fuera de alcance |
| Tareas/alertas/calendario | Tareas ligadas, estados, alertas derivadas con leído/snooze, agenda diaria/semanal/mensual | Asignación ficticia si útil, filtros, acciones directas, fechas de revisión y trazabilidad |
| Automatizaciones | Reglas y simulación, candidatos de tareas revisables e idempotentes, historial | Triggers/condiciones/acciones tipadas, historial homogéneo, reintentos controlados, simulación de flujos; sin worker remoto |
| Campañas | Borradores y audiencia con consentimiento registrado | Segmentos, etiquetas, exclusiones y revisión actualizada; envío masivo fuera de alcance |
| Copilot | Herramientas locales globales y contextuales, revisión de expedientes, candidatos, presupuestos, guías, mensajes | Enrutado tipado, fuentes, acciones revisables; modelo opcional desacoplado y sin costes por defecto |
| Persistencia/portabilidad | IndexedDB, importación de investigación, exportación JSON local con blobs | Migraciones, importación/restauración validada, recuperación sin sobrescribir inadvertidamente, seguridad de archivos y cuotas |

### 4.1 Requisitos de interacción y dominio

**Dashboard.** Todos los indicadores deben tener fórmula, fuente, ventana temporal y enlace a registros reales. No contar alternativas como ventas acumuladas ni considerar presupuestos ingresos realizados.

**Cliente.** Ficha contextual con datos de contacto, origen, idioma, etiquetas, preferencias, consentimiento, acompañantes, solicitudes, viajes, propuestas, reservas, pagos, tareas y comunicaciones. Un email compartido no prueba identidad. Datos sintéticos únicamente. No incorporar pasaportes reales.

**Solicitudes y pipeline.** Disney + Universal + crucero + hotel + vuelo + traslado + actividades + seguro pueden combinarse. La conversión reutiliza cliente, fechas, presupuesto, viajeros y preferencias; una solicitud no crea expedientes duplicados. Estados y transiciones validados; ganar solo tras registrar una aceptación/reserva coherente, no al crear un borrador.

**Expediente.** Centro operativo: resumen, viajeros, proveedores, propuestas, reservas/servicios, pagos, itinerario, documentos, comisiones, guía, publicación, actividad, comunicaciones y Copilot. Agrupa pestañas si procede. Encabezado con cliente, destino, fechas, estado, próxima acción, importes y alertas. Mantén el contexto de la entidad seleccionada; no obligues a seleccionarla de nuevo.

**Proveedores.** El usuario considera España el mercado objetivo de los candidatos del catálogo, pero no equivale a elegibilidad verificada ni registro activo. No insertar una lista privada de registros ni comisiones reales en datos públicos. Fuentes, fechas, marcas/navieras, productos, mercados, especialidades, contactos profesionales públicos autorizados, enlaces, evidencias, acuerdos, renovaciones, condiciones y rendimiento. La investigación es desigual y no constituye una verificación exhaustiva de mercado. Importar de forma validada e incremental, preservando IDs, acuerdos locales y relaciones; desconocido no es cero.

**Comercial.** Ejemplo sintético: un crucero mediterráneo con tres proveedores hipotéticos al 17%, 14% y 12%; comparar precio final, base comisionable, comisión bruta, parte retenida por la agencia y neto, señal, cancelación, pago y adecuación. No elegir automáticamente el porcentaje mayor si la oferta no es equivalente o peor para el cliente. Prioridad de excepciones/promociones/estándar, fechas y conflictos. Céntimos enteros y precisión exacta; evitar floats en importes definitivos. Registrar evidencia, snapshots y reglas aplicadas. No inventar disponibilidad.

**Propuestas.** Partidas, cantidades, precios, impuestos/tasas/descuentos si procede, alternativas de interior/balcón/suite o paquetes diferentes, fotos autorizadas, condiciones, caducidad y versiones. Seleccionar una alternativa y versión de forma inequívoca. Preservar versiones sustituidas. PDF/HTML coherentes con el modelo, no con cifras recalculadas independientemente. Aceptación y envío reales requieren infraestructura externa y no se simulan como completados.

**Reservas y servicios.** Diferencia planificación, reserva registrada localmente, confirmación revisada, emisión y cancelación. Localizador y proveedor asociados a la propuesta; varios servicios por reserva. Campos por tipo (vuelo, hotel, crucero, entrada, traslado, seguro, actividad), fechas, viajeros, documentos y condiciones. Cambios y devoluciones preservan histórico; no realizar transacciones reales.

**Finanzas.** Calendario suma exactamente el total de la reserva. Cobros idempotentes y reembolsos mediante movimientos históricos, no borrado de cobros. Comisión estimada/confirmada/cobrada/pendiente y ajustes independientes de fondos del viajero. Conciliación con extractos ficticios y revisión manual, sin enviar a contabilidad.

**Itinerarios y guías.** Día, hora local, dirección, ubicación, transporte, descripción, fotos, notas de cliente, referencia de servicio y documentos. Plantillas, fuentes y fecha de verificación. Una sugerencia no es una reserva confirmada. No fabricar recomendaciones actualizadas, precios u horarios.

**Documentos.** Límites de tamaño/páginas, extracción local PDF con evidencia, validación de referencias, importes y fechas, conflicto y revisión humana antes de escribir en el expediente. OCR debe ser opcional, local y evaluado por rendimiento, tamaño y seguridad. Distinguir texto digital de escaneado, interpretación de confirmación y autenticidad. No enviar archivos a terceros.

**Portal/publicación.** Snapshot versionado y selección explícita de datos de cliente, itinerario, guía, propuesta aprobada, pagos y adjuntos. Nada de notas internas o acuerdos comerciales. Revocación solo local; un archivo descargado no se puede retirar. Una demo en navegador no proporciona aislamiento de seguridad, autenticación ni enlaces privados. No presentar esa capacidad como existente.

**Comunicaciones.** Plantillas y registro manual vinculados, correo, WhatsApp, teléfono, notas. Abrir un enlace no prueba envío. Diferenciar preparado, abierto, registrado manualmente y entrega verificada (esta última fuera de alcance).

**Automatizaciones.** Trigger → condiciones → acciones → revisión → ejecución → historial. Ejemplos: nueva solicitud/calificación, presupuesto sin respuesta/seguimiento, pago próximo/recordatorio, salida/documentación, regreso/valoración, comisión/conciliación, acuerdo/vencimiento. Simular o generar tareas y borradores locales, no envíos. Identidades estables, revalidación y logs. No introducir un editor de grafos complejo si no aporta valor.

**Campañas.** Audiencia activa con consentimiento explícito, idioma, etiquetas, preferencias e historial; borradores congelados y reevaluación de elegibilidad. No inferir consentimiento ni enviar campañas.

**Copilot.** Petición → interpretación → herramienta tipada → validación → ejecución determinista → resultado con fuentes → revisión humana. Contexto limitado al expediente. Herramientas de lectura por defecto; propuestas de acciones revisables. Nunca SQL arbitrario, comandos ni permisos superiores; no inventar precios/comisiones/disponibilidad. No activar modelos externos. El adaptador opcional existente debe permanecer separado del bundle.

## 5. Componentización y arquitectura objetivo

No impongas una nueva estructura antes de revisar la existente. Propón límites de dominio y dependencias permitidas, conservando el código funcional. Evalúa agrupaciones por customers, inquiries/sales, trips/travelers, suppliers/products/agreements/pricing, proposals/reservations/services, payments/commissions, documents/itineraries/guides/publication, communications/tasks/automation/campaigns/analytics/copilot.

Separa presentación, formularios, casos de uso, motores, contratos de persistencia, integraciones y observabilidad. Las reglas comerciales no viven duplicadas en React. Evita componentes gigantes y fragmentación sin utilidad.

Inventaría componentes, hooks, utilidades, CSS y formularios con ruta, responsabilidad, dependencias, estado, variantes y duplicaciones. Evalúa el sistema visual existente antes de introducir una librería o cambiar framework.

**Componentes compartidos a evaluar (no crear automáticamente):** Button, Input, Select, DatePicker, MoneyInput, PercentageInput, SearchInput, DataTable, Pagination, FilterBar, Modal/Drawer, Tabs, StatusBadge, EmptyState, LoadingState, ErrorState, ConfirmDialog, EntityHeader, MetricCard, Timeline, ActivityFeed, FileUploader, DocumentPreview y EntitySelector.

**Componentes de dominio a evaluar:** CustomerHeader, TravelFileHeader, TravelerCard, SupplierCard, CommissionBreakdown, SupplierComparisonTable, ProposalBuilder, ProposalOptionCard, BookingCard, ServiceStatus, PaymentSchedule, ItineraryDay, ItineraryActivity, DestinationGuideCard, TravelDocumentCard, CommunicationComposer.

Identifica por nombre y ubicación qué se reutiliza, adapta, consolida o descarta. Diseña API de props y estados, accesibilidad por teclado, focus, contraste WCAG 2.2 AA como objetivo, densidad, responsive y temas claro/oscuro. No declares conformidad sin auditoría.

Decide qué hacer con la interfaz legacy: mantener compatibilidad, corregir divergencias o retirarla solo con aprobación y evidencia de paridad. Asegura que ambas no corrompan el workspace compartido.

## 6. Flujos obligatorios de TASS

1. F01 Solicitud → Cliente → Expediente.
2. F02 Oportunidad → Presupuesto.
3. F03 Aceptación → Reserva.
4. F04 Servicios → Confirmaciones.
5. F05 Señal → Cuotas → Cobros.
6. F06 Itinerario → Portal.
7. F07 Documentación → Entrega.
8. F08 Seguimiento → Archivo.
9. F09 Archivo → Recuperación.
10. F10 Campaña → Solicitudes.
11. F11 Venta → Comisión → Liquidación.
12. F12 Evento → Alerta → Acción.

Para cada recorrido: punto de entrada, componentes, entidades, validación, estados/transiciones, mutaciones y persistencia, límites de contexto y seguridad, errores, pruebas, cobertura observada, dependencias, brechas y criterios de aceptación. Indica qué parte solo puede simularse localmente. Añade recorridos de importación de proveedores, comparación de acuerdos, exportación/restauración, Copilot, PDF y actualización sin pérdida de datos.

## 7. Modelo de datos local

Audita los tipos y funciones existentes, Workspace/AppWorkspace y los object stores/transacciones de IndexedDB. No inventar un esquema SQL remoto. Entrega diagrama entidad-relación conceptual y esquema de persistencia local: IDs, relaciones, cardinalidades, restricciones, campos derivados, estados, snapshots, versiones, datos opcionales y validaciones.

Revisa clientes duplicados, IDs de proveedor al reimportar, links huérfanos, referencias a propuestas sustituidas, reservas, servicios, cobros, comisiones, adjuntos, consentimiento y publicaciones. Documenta estrategias de migración entre versiones locales, compatibilidad de workspaces viejos, datos iniciales, backups, restore validado y rollback; nada de reset automático. No ejecutar migraciones destructivas.

## 8. Seguridad y límites de la demo

Revisa CSP, rutas, sanitización, validación de entradas, archivos y URLs, XSS, exportación HTML/PDF, escape, worker PDF, límites y descompresión, copias de seguridad, dependencias y exposición de assets públicos. No considerar IndexedDB una frontera de autorización o almacenamiento cifrado. Evitar propagación accidental de datos privados en screenshots, logs o exports. Usar origen seguro cuando se requiera crypto/clipboard.

No publicar secretos, datos reales o acuerdos privados. No exponer claves al navegador. No diseñar un falso login que aparente proteger datos públicos. Documentar explícitamente limitaciones de revocación y separación local, y advertencias en importación/exportación.

Auth real, RLS, almacenamiento remoto, RGPD de una agencia operativa, portal autenticado, backups remotos y producción se pueden registrar como futuros requisitos fuera de alcance, no como tareas a implementar ahora.

## 9. Integraciones: evaluación, no activación

Moneybird, Resend, WhatsApp Business, Stripe, n8n, APIs de proveedores, calendarios, formularios de captación, modelos de IA y OCR son referencias o posibles extensiones. Evalúa únicamente sus límites y contratos futuros: propósito, datos, autorización, privacidad, costes, errores, idempotencia, alternativa manual y prioridad. No consultar cuentas reales ni activar conexiones. No asumir que proveedores tienen APIs accesibles. Mantener la demo sin llamadas de pago ni backend. Priorizar archivos locales, motores tipados y simulaciones transparentes.

## 10. UX, accesibilidad y experiencia de presentación

Mantén la identidad Atlas, estilo profesional de agencia, navegación lateral, búsqueda, tabs, estados, atajos, componentes responsive y modo oscuro/claro. Revisa los patrones de las referencias competitivas antes de recomendar cambios.

Evalúa UI real en navegador, incluyendo desktop y móvil, diálogos, tablas, overflow, filtros, estados vacíos, feedback, errores, navegación entre entidades, foco y carga. Cada botón debe cumplir su función o explicar el límite local. No usar mockups para sustituir funcionalidades. Mejora el escenario de demostración con datos ficticios coherentes (p. ej. viaje combinado parques + crucero) y recorrido repetible. Compara el diseño actual con el resultado objetivo, usando capturas reales si puedes ejecutarlo.

## 11. Pruebas y Definition of Done

Consulta resultados reales de CI del commit auditado. La rama tiene pruebas Node y Playwright, typecheck y build; no reutilices cifras de ejecuciones antiguas como certificación del HEAD. Evalúa:
- Tests de unidad, integración, contratos, E2E, accesibilidad, persistencia, migraciones locales y rendimiento.
- Dinero exacto, comisiones, reglas en conflicto, equivalencia de cotizaciones y unknown/null.
- Alternativas exclusivas, versiones, reservas idempotentes, cambios/cancelaciones, cuotas, pagos/ajustes y conciliación.
- Aislamiento funcional por expediente, importación, archivos/PDF, evidencia documental, publicación/revocación local y escape.
- Consentimiento, automatizaciones repetidas, alertas derivadas, Copilot read-only, filtros y navegación contextual.
- Recarga sin pérdida, workspaces antiguos, errores de cuota/almacenamiento, backup/restore y builds estáticos.

Comandos de referencia: npm test, npm run typecheck, npm run build, npm run test:e2e; verifica package.json. Añade pruebas nuevas para brechas durante la futura implementación, no elimines aserciones útiles para que CI pase.

Definition of Done propuesta: flujo funcional y persistente, tipos y validaciones, sin duplicación injustificada, accesibilidad razonable, manejo de fallos, tests relevantes, documentación actualizada y ninguna regresión ni operación real simulada como exitosa.

## 12. Entregables de planificación

Genera documentación verificable dentro de docs/audit/ (o aprovecha la estructura existente si es mejor). No sobrescribas planes anteriores sin explicar qué queda obsoleto.

A. CURRENT_STATE_AUDIT.md: estado ejecutivo, riesgos, deuda, módulos, evidencias, CI y limitaciones.
B. FEATURE_MATRIX.md: funcionalidad, estado local, archivos, evidencia, tests, brecha, alcance y prioridad.
C. COMPONENT_AUDIT.md y COMPONENT_REGISTRY.md: inventario y reglas de reutilización, componentes nuevos justificados.
D. TARGET_ARCHITECTURE.md: diagrama, módulos, capas, contratos, flujo, dependencias, estructura y estrategias de persistencia.
E. DATA_MODEL.md: modelo conceptual y migraciones IndexedDB, integridad y recuperación.
F. REFACTOR_MATRIX.md: reutilizar, adaptar, consolidar, reimplementar justificadamente, descartar o aplazar; origen/destino exactos dentro del repo.
G. USER_FLOWS.md: los doce recorridos y escenarios adicionales con criterios de aceptación.
H. UX_REFERENCES.md, DESIGN_SYSTEM.md y BENCHMARK_RESULTS.md: resultados verificados del benchmark, sin sobrescribir sus instrucciones.
I. SECURITY_PLAN.md, INTEGRATIONS.md y TESTING_STRATEGY.md: límites, alternativas locales y cobertura.
J. IMPLEMENTATION_ROADMAP.md y ADR en adr/: decisiones, alternativas, consecuencias, tareas y dependencias.
K. MASTER_PLAN.md: resumen y enlaces a los entregables, estado y orden de ejecución.

Para cada tarea del roadmap: ID estable, objetivo, evidencia actual, rutas/símbolos afectados, componentes existentes a reutilizar, cambios de modelo local, dependencia, riesgo, aceptación, pruebas, complejidad relativa y prioridad P0/P1/P2/P3.

Orden inicial a validar:
- Fase 0: auditoría y arquitectura.
- Fase 1: consolidación de componentes, persistencia, navegación y experiencia.
- Fase 2: completar clientes, solicitudes, expedientes y operativa.
- Fase 3: productos, acuerdos y motor comercial.
- Fase 4: presupuestos, reservas, servicios, pagos, comisiones y conciliación local.
- Fase 5: documentos, PDF y OCR local si viable.
- Fase 6: itinerarios, guías, portal local y publicación.
- Fase 7: comunicaciones, calendario, campañas y automatización.
- Fase 8: Copilot contextual, herramientas y analítica.
- Fase 9: seguridad local, restauración, rendimiento, accesibilidad, CI, demo final y compatibilidad Sites.

No hagas todas las fases de golpe. Diseña incrementos pequeños y PR independientes, con responsables de áreas y dependencias para que Codex y Claude puedan alternarse sin duplicar trabajo. Documenta decisiones ADR y bloqueos reales.

## 13. Resultado y primera respuesta

Entrega primero la auditoría y el plan, no código. Explica qué existe, qué funciona, qué falta, qué está duplicado, qué se reutiliza y cómo se verificará. Identifica los componentes a refactorizar con evidencia y los primeros incrementos prioritarios.

Solo solicita intervención si hay una decisión de alcance, privacidad, coste o compatibilidad que bloquee de verdad. Para incertidumbres no bloqueantes, documenta una decisión provisional reversible. No accedas a otros repositorios ni propongas la migración al CRM privado como parte de esta tarea.

**Detente después de entregar la planificación. Espera aprobación antes de implementar.**
