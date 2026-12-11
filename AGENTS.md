# Instrucciones del proyecto

- Tras cada petición, añade una entrada al final de `docs/change-log.md` con fecha ISO, título corto y los campos **Petición**, **Solución/respuesta** y **Tareas derivadas** (checklist; `Ninguna` si no hay). Se aplica salvo que la petición lo prohíba o la sesión esté en modo Plan.
- Usa LF como final de línea en todos los archivos de texto que crees o modifiques. No hagas conversiones masivas ni cambios exclusivos de finales de línea salvo que se solicite explícitamente.
- No realices commits salvo petición explícita.

## Documentación y precedencia

- `docs/rules.md` y `docs/spawns.md` son contrato: si el código discrepa, se corrige el código. `docs/network.md` describe el protocolo y lo traduce `server/protocol.js` (`ENGINE_ERROR_MAP`). `docs/ui.md` describe la presentación: si discrepa, manda el código.
- El bloque "Decisiones canónicas" que abre cada documento manda sobre el resto de ese documento. No dupliques reglas entre documentos: enlaza.
- Códigos distintos en `network.md` o `ui.md` no son error si están en `ENGINE_ERROR_MAP`.
- Ante una discrepancia, cita `archivo:línea`, no la resuelvas en silencio y corrige el documento en la misma tarea.

## Subagentes

- `explore` para localizar código; `general` para investigación multi-paso. No se delegan decisiones, `docs/`, `AGENTS.md`, la revisión final ni los commits.
- Pasa al subagente el contrato relevante y el formato de salida, no el historial. Contrasta lo que devuelve: sus referencias pueden ser falsas.

## Verificación

- Antes de cerrar: `npm test`, `npm run check`, `node --check` de cada JS tocado y `git diff --check`.
- LF: un CR suelto es un fallo. No conviertas archivos enteros.
