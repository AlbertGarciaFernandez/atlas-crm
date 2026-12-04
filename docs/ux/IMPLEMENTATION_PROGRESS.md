# Atlas CRM — Progreso de refinamiento

| Bloque | Estado | Evidencia y límites |
|---|---|---|
| F0 · AUD-01–04 | Baseline reproducible, auditoría con pendientes manuales | `cfb37ca`, `feat/ux-refinement`; 180 unit, 79 E2E, tipos/build/artefacto OK; 184 capturas de rutas y tres de estados. [Hallazgos](UX_UI_AUDIT.md), [capturas](VISUAL_QA.md). CI remoto no comprobado por CLI sin credenciales. |
| F1 · DS-01 / UX-03 | Corrección de contorno verificada; resto de F1 abierto | `e2e/ux-focus.spec.mjs` reprodujo el marco de ancho completo antes de la corrección. Después: 180 unit, 81 E2E, tipos/build/artefacto OK; comparación de escritorio/móvil y ambos temas en [QA](VISUAL_QA.md). Sin cambios en el router o los datos. |
| F1 · DS-01/02/03 | Siguiente | Consolidar tokens, crear piloto de modal de cliente a partir de `CustomerForm` y validar cancelación, foco y errores de persistencia. |
| F2–F7 | Pendientes | Ver [plan](UX_REFINEMENT_PLAN.md). |

Sin dependencias nuevas. No se tocó `main`, la rama de referencia ni datos locales del usuario. Sin push, merge, despliegue ni publicación.
