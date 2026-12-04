# Atlas CRM — Evidencia visual

## Antes (`cfb37ca`)

En el worktree de UX, artefactos locales ignorados en `preview-screenshots/ux-baseline/`. `report.json` es el índice de rutas, tamaños, heading, consola, desborde y sondas de interacción. 184 capturas de superficies + tres interacciones. Los binarios no se versionan.

```sh
npm ci
npm run build
python3 scripts/serve-e2e.py 43188
```

En otra terminal, sobre el mismo checkout: `node scripts/capture-ux-baseline.mjs http://127.0.0.1:43188`. Correr sobre build del SHA de referencia para conservar el «antes»; usar un directorio de salida distinto (tercer argumento) para no sobrescribirlo. Fixtures iniciales, locale `en-GB`, zona `Europe/Madrid`, primeros contextos por tamaño y tema; el reloj de alertas no se congela en este harness y sus estados pueden variar con el día. Reprobar con reloj explícito al tomar comparativas de métricas.

| Evidencia | Resultado inspeccionado |
|---|---|
| `1440x900-light-overview.png` | Contorno naranja de ancho completo; mucha navegación por defecto; hero y datos ocupan el primer viewport. |
| `1440x900-light-sales.png` | El formulario tapa la vista de trabajo inicial. Captura lateral abre 25 destinos. |
| `390x844-dark-file-quotes.png` | Layout cabe sin desborde en `documentElement`, pero la apertura directa enfoca contexto y oculta el header por desplazamiento; tabs necesitan scroll. |
| `1440x900-light-command-palette.png`, `390x844-*-sidebar-open.png` | Estados alternativos existentes. Escape de paleta y cierre de menú al navegar verificados por script. |

Set automático: 1920×1080, 1440×900, 1280×800, 1024×768, 768×1024, 390×844; claro y oscuro en superficies principales. En el baseline no existe colapso de barra de escritorio, alta modal de cliente, drawer de oportunidad ni overlay de drag; las capturas correspondientes son lista/formulario inline, Pipeline y menú móvil equivalentes, no recreaciones. No se han inspeccionado manualmente todos los PNG ni realizado pruebas con hardware táctil.

## Después — F1 / UX-03

Cuatro capturas en `preview-screenshots/ux-after-focus/`, Dashboard claro/oscuro a 1440×900 y 390×844; inspección directa del par escritorio claro y móvil oscuro. El foco inicial acota el contorno al título: ~300 px en un contenedor de 1110 px en escritorio y ~205 px en un contenedor de 358 px en móvil. El anillo de 2 px sigue visible, no afecta a los demás controles. `e2e/ux-focus.spec.mjs` comprueba el foco inicial y la navegación con Enter/Tab en ambos temas. Esta evidencia no cubre aún los cambios futuros de shell o flujo de alta.

## Después — F1 / modal de cliente

Ocho capturas en `preview-screenshots/ux-customer-modal/`: directorio y modal a 1440×900 y 390×844, claro y oscuro. Inspección directa del directorio en escritorio claro, el modal en escritorio claro y el modal en móvil oscuro. Comparar el directorio con `ux-baseline/1440x900-light-customers.png`: los registros y filtros quedan visibles sin mostrar el formulario de alta. En móvil el formulario pasa a una columna y los botones de guardar y cancelar quedan visibles mientras se desplaza el formulario. La revisión se hizo en Chromium, no en hardware táctil ni con lector de pantalla.

## Después — F2 / contexto

`preview-screenshots/ux-navigation-context/`: expediente Orlando (Quotes) y paleta filtrada por Finance a 1440×900 y 390×844 en ambos temas. Comparar con `ux-baseline/1440x900-light-file-quotes.png` y `ux-baseline/390x844-dark-file-quotes.png`. La captura confirma sección, expediente y panel en el encabezado; la paleta alcanza Commission ledger por teclado. La barra lateral aún es la original y el header puede partirse en dos líneas en móvil. No se detectó desborde de página en las capturas del expediente.

## Después — F2 / sidebar

`preview-screenshots/ux-sidebar/`: Customers a 1440×900 con barra expandida y compacta y a 390×844 con menú abierto, en ambos temas. Comparar contra `ux-baseline/1440x900-light-customers.png`. `e2e/sidebar.spec.mjs` cubre el número de controles iniciales, la ruta activa, persistencia de carril, teclado, Escape y cierre móvil.

## Después — F2 / Settings

`e2e/settings.spec.mjs` genera `preview-screenshots/ux-settings/` a 1440×900 y 390×844, claro y oscuro, y comprueba que la página no desborda horizontalmente. Settings no existía en el baseline; comparar la retirada de acciones del encabezado con las capturas originales de Overview. Las capturas son de un workspace sintético y no contienen ningún archivo importado.

## Después — F3 / Pipeline inicial

Comparar `ux-baseline/1440x900-light-sales.png` con `ux-pipeline/1440x900-light-board.png`: el tablero y la primera tarjeta ya entran en la primera pantalla. `ux-pipeline/390x844-dark-inquiry.png` muestra el formulario bajo demanda con foco visible y acciones al pie. Ambas capturas se inspeccionaron en Chromium. La prueba `e2e/sales.spec.mjs` reproduce el alta, comprueba los datos tras recargar y conserva las pruebas de transición y analítica. No se ha implementado el arrastre en este incremento.

## F3 · Arrastre y tabla

`preview-screenshots/ux-pipeline/1440x900-light-dragging-refused-target.png` (tarjeta Costa Rica arrastrada: Qualified y Lost permitidas con borde discontinuo, Won atenuada) y `1440x900-light-table.png` (tabla filtrada). Inspeccionadas en Chromium; se corrigió el salto de línea del importe en tarjetas estrechas. Sin hardware táctil ni lector de pantalla.

## F3 · TASS-01/02/03

`preview-screenshots/ux-intake/1440x900-light-request-form.png` (formulario con dos edades y bloques Disney y crucero) y `1440x900-light-trip-files.png` (lista filtrada por Quoting y búsqueda). Inspeccionadas en Chromium; se cambiaron las etiquetas ambiguas From/To por Start date/End date. Sin móvil ni modo oscuro en este incremento.

## F4 · Reemplazo guiado

`preview-screenshots/ux-scenarios/1440x900-light-preview.png`: vista previa del escenario vacío con conteos actuales y resultantes, copia y confirmación. Inspeccionada en Chromium; sin móvil ni modo oscuro en este incremento.
