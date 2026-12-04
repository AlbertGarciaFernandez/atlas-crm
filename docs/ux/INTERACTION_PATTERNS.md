# Atlas CRM — Patrones de interacción

## Alta breve en diálogo: piloto de Customers

- El directorio es la vista inicial. **New customer** abre un `<dialog>` nativo con título/descripción accesibles y foco en Name. El navegador mantiene el fondo inerte. La paleta no se superpone a otro diálogo.
- **Add customer** usa el `CustomerForm` compartido con la ficha y conserva `saveCustomer` como autoridad. El navegador señala campos que no cumplen los requisitos HTML; errores del dominio o de persistencia aparecen en el interior del modal, conservando el borrador y llevando el foco al mensaje. Duplicados conservan su revisión explícita. Los campos siguen en memoria: no se copian al almacenamiento del navegador sin un guardado válido.
- Escape y **Cancel** cierran un formulario intacto. Si se editó, tienen una revisión interna con **Keep editing** como opción enfocada; no se abre un modal anidado. Volver a editar conserva los valores. Cerrar devuelve el foco al botón que abrió el diálogo; no se cierra durante un guardado pendiente. Un fallo de escritura no confirma ni cierra el alta.
- Recarga o salida del documento con borrador usa el aviso estándar del navegador cuando está disponible. **Pendiente para el shell:** protección del historial de hash (Back/Forward dentro del mismo documento). No se promete protección para ese gesto todavía.

Pruebas: `e2e/customer-modal.spec.mjs`, `e2e/customer-details.spec.mjs`, `e2e/demo-connected.spec.mjs`, `e2e/react.spec.mjs`.

## Alta multiproducto desde el Pipeline

**New inquiry** abre el mismo formulario de dominio que usa Inbox. No se monta al consultar el tablero. Escape o Cancel revisan el descarte de un borrador editado; un error de dominio o escritura se anuncia dentro del diálogo y mantiene los datos. Solo un guardado confirmado cierra el alta y devuelve el foco. La limitación de navegación Back/Forward también aplica a este diálogo.

## Cambio de etapa: selector, arrastre y tabla

Todas las entradas llaman a `move` en `react-ui/sales.tsx`, que usa `checkStageMove` antes de pedir confirmación (Lost) y `changeStage` dentro del guardado. Un rechazo no mueve nada: la tarjeta queda en su columna, el motivo aparece en la tarjeta o fila con `role=alert` y el anuncio sale por la región `aria-live`. Remedios: «Open trip quotes» para Won sin aceptación, «Choose a linked quote» para Proposal sin presupuesto vigente. Durante el arrastre, cada columna muestra si aceptaría la tarjeta con la misma comprobación; Escape cancela. El agarre no recibe foco: el teclado usa Move stage.
