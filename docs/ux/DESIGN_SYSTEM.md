# Atlas CRM — Base visual compartida

## Tokens activos

`react-ui/style.css` contiene los tokens consumidos por el build estático, sin fuentes o librerías remotas. React y legacy siguen construyéndose por separado; estos tokens son del workspace React.

| Uso | Variables | Claro / oscuro |
|---|---|---|
| Página, paneles, métricas y diálogos | `--canvas`, `--surface`, `--ink` | `#f5f7fa`, `#fff`, `#172d44` / `#101e2b`, `#182b3d`, `#e5edf5` |
| Separación y texto secundario | `--line`, `--muted` | `#e1e7ed`, `#52647a` / `#35475a`, `#a9bbce` |
| Campos y etiquetas | `--control-bg`, `--control-line`, `--label-ink` | `#fff`, `#cedae4`, `#30475d` / `#142535`, `#455a6e`, `#d7e4f0` |
| Acción principal, error y foco | `--accent`, `--danger`, `--focus-ring` | `#087b82`, `#8e292b`, `#a6570c` / `#59c9bd`, `#ffb4ad`, `#f4ba67` |

Conservar marca azul marino/teal y tipografía del sistema. Aplicar los tokens en lugar de variantes por tema duplicadas. El anillo de foco responde al tema y no se elimina; el título de destino se ajusta al ancho del texto. No inferir conformidad completa de contraste a partir de estos pares.

- El diálogo de formularios consume la superficie compartida, radio base (14 px) e inset de 24 px (16 px bajo 540 px). Formularios y listados mantienen su semántica HTML; [registro](COMPONENT_REGISTRY.md) y [patrones](INTERACTION_PATTERNS.md).
- Impresión: en modo oscuro se usan superficies y tinta claras de impresión; evitar alterar las vistas exportables con CSS de navegación. Se conserva `prefers-reduced-motion`.
- Pendientes: escala completa de espaciado/densidad, mejores estados de controles, contraste manual de todos los módulos y consolidación gradual de estilos históricos. No elevar el presupuesto del artefacto para incorporar variantes cosméticas.
