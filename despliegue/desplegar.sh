#!/usr/bin/env bash
# Publica en la VPS la última versión del mapa que esté en GitHub. Como root, en la VPS:
#   /srv/mapamuni/desplegar.sh [sha]      (con sha, exige que la rama main esté en ese commit)
#
# Baja el repo a una carpeta temporal, revisa los archivos, los copia a versiones/ y recién
# entonces cambia el enlace `actual`. Si el sitio no responde bien, vuelve solo a la anterior.
# No toca nginx ni ningún otro proyecto.
set -euo pipefail
cd /

PROYECTO=mapamuni
RAIZ=/srv/$PROYECTO
REPO=https://github.com/DIA-SMT/MapearMuni.git
SITIO=projects/palacio/site
DOMINIO=$(cat "$RAIZ/dominio")
ESPERADO=${1:-}

exec 9> "$RAIZ/.desplegando"
flock -n 9 || { echo "FALLO: ya hay un despliegue en curso."; exit 1; }

como() { sudo -H -u "$PROYECTO" "$@"; }
TMP=$(como mktemp -d "/tmp/$PROYECTO.XXXXXX")
trap 'rm -rf -- "$TMP"' EXIT

echo ">> 1 · Bajar main"
como git clone -q --depth 1 --branch main --filter=blob:none --sparse "$REPO" "$TMP/repo"
como git -C "$TMP/repo" sparse-checkout set "$SITIO"
SHA=$(como git -C "$TMP/repo" rev-parse HEAD)
if [ -n "$ESPERADO" ] && [ "${SHA:0:${#ESPERADO}}" != "$ESPERADO" ]; then
  echo "FALLO: main está en $SHA y se esperaba $ESPERADO. No se tocó nada."; exit 1
fi

echo ">> 2 · Revisar los archivos"
DE="$TMP/repo/$SITIO"
[ -s "$DE/index.html" ] && [ -s "$DE/building.json" ] || { echo "FALLO: falta index.html o building.json."; exit 1; }
python3 -c 'import json,sys; b=json.load(open(sys.argv[1],encoding="utf8")); assert b["levels"] and b["entrances"]' "$DE/building.json" \
  || { echo "FALLO: building.json no se puede leer. No se tocó nada."; exit 1; }

echo ">> 3 · Copiar y cambiar la versión"
VER="$RAIZ/versiones/$(date +%Y%m%d-%H%M%S)-${SHA:0:7}"
como cp -r "$DE" "$VER"
chmod 755 "$VER"; find "$VER" -type f -exec chmod 644 {} +
ANTERIOR=$(readlink -f "$RAIZ/actual" 2>/dev/null || true)
cambiar() { como ln -sfn "$1" "$RAIZ/actual.nuevo" && como mv -T "$RAIZ/actual.nuevo" "$RAIZ/actual"; }
cambiar "$VER"

# sin sitio en nginx todavía (primera instalación) no hay nada que probar
if [ ! -e "/etc/nginx/sites-enabled/$PROYECTO" ]; then echo "LISTO: $VER (falta el sitio de nginx)"; exit 0; fi
bien() {
  local f
  for f in index.html building.json; do
    curl -fs -m 20 --resolve "$DOMINIO:443:127.0.0.1" "https://$DOMINIO/$f" | cmp -s - "$VER/$f" || return 1
  done
}
if ! bien; then
  if [ -n "$ANTERIOR" ] && [ -d "$ANTERIOR" ]; then cambiar "$ANTERIOR"; echo "FALLO: el sitio no responde bien; volví a $ANTERIOR"
  else echo "FALLO: el sitio no responde bien y no hay versión anterior."; fi
  exit 1
fi

# quedan las 3 últimas versiones
ls -1 "$RAIZ/versiones" | sort -r | tail -n +4 | while read -r vieja; do
  case "$vieja" in ""|*/*|.*) continue ;; esac
  rm -rf -- "$RAIZ/versiones/$vieja"
done
echo "LISTO: https://$DOMINIO · versión ${SHA:0:7}"
