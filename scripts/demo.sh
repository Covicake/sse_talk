#!/usr/bin/env bash
# Atajos del presentador para la demo de SSE. Cada acción es una petición HTTP normal.
#
#   scripts/demo.sh mensaje "Hola desde el servidor"
#   scripts/demo.sh votacion "¿Qué usabais?" "Polling" "WebSockets" "Nada"
#   scripts/demo.sh cerrar-votacion
#   scripts/demo.sh corte [retryMs] [cerrar|503] [duracionMs]
#   scripts/demo.sh reset
#   scripts/demo.sh pagina entrada|difusion|actividad|votacion|corte|texto
#   scripts/demo.sh siguiente        (y anterior)
#
# Entorno: ADMIN_TOKEN (obligatorio) y BASE_URL (por defecto http://localhost:8080).
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:8080}"
if [ -z "${ADMIN_TOKEN:-}" ]; then
  echo "Falta ADMIN_TOKEN en el entorno (exporta ADMIN_TOKEN=... antes de usar el script)." >&2
  exit 1
fi

# Escapa comillas y barras para meter un texto en un JSON (no cubre saltos de línea).
esc() { printf '%s' "$1" | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g'; }

# llamar <ruta> [cuerpo JSON]
llamar() {
  local args=()
  if [ -n "${2:-}" ]; then args+=(-d "$2"); fi
  curl -sS -X POST "$BASE_URL/admin/$1" \
    -H "Authorization: Bearer $ADMIN_TOKEN" \
    -H 'Content-Type: application/json' \
    ${args[@]+"${args[@]}"} \
    -w '\n[HTTP %{http_code}]\n'
}

accion="${1:-}"
[ $# -gt 0 ] && shift

case "$accion" in
  mensaje)
    [ $# -ge 1 ] || { echo 'uso: demo.sh mensaje "texto"' >&2; exit 2; }
    llamar mensaje "{\"texto\":\"$(esc "$1")\"}"
    ;;
  votacion)
    [ $# -ge 3 ] || { echo 'uso: demo.sh votacion "pregunta" "opción 1" "opción 2" [...]' >&2; exit 2; }
    pregunta="$1"; shift
    opciones=""
    for o in "$@"; do opciones="${opciones:+$opciones,}\"$(esc "$o")\""; done
    llamar votacion "{\"pregunta\":\"$(esc "$pregunta")\",\"opciones\":[$opciones]}"
    ;;
  cerrar-votacion)
    llamar votacion/cerrar
    ;;
  corte)
    llamar corte "{\"retryMs\":${1:-8000},\"modo\":\"${2:-cerrar}\",\"duracionMs\":${3:-15000}}"
    ;;
  reset)
    llamar reset
    ;;
  pagina)
    [ $# -ge 1 ] || { echo 'uso: demo.sh pagina entrada|difusion|actividad|votacion|corte|texto' >&2; exit 2; }
    llamar pagina "{\"pagina\":\"$(esc "$1")\"}"
    ;;
  siguiente)
    llamar pagina '{"accion":"siguiente"}'
    ;;
  anterior)
    llamar pagina '{"accion":"anterior"}'
    ;;
  *)
    sed -n '2,14p' "$0" >&2
    exit 2
    ;;
esac
