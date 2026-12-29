#!/usr/bin/env bash
# Primera instalación en la VPS. Se corre UNA vez, como root:
#   bash instalar.sh <dominio> [sha]       (con desplegar.sh en la misma carpeta)
#
# Crea el usuario y la carpeta del proyecto, baja el mapa y arma su sitio de nginx con
# certificado. El mapa son sólo archivos: no usa puerto, base de datos ni procesos.
# Lo único compartido con los demás proyectos es la recarga de nginx, y sólo si `nginx -t` da bien.
set -euo pipefail

PROYECTO=mapamuni
RAIZ=/srv/$PROYECTO
DOMINIO=${1:?falta el dominio}
SHA=${2:-}
AQUI=$(cd "$(dirname "$0")" && pwd)
SITIO=/etc/nginx/sites-available/$PROYECTO
ENLACE=/etc/nginx/sites-enabled/$PROYECTO

for x in "$RAIZ" "$SITIO" "$ENLACE"; do [ ! -e "$x" ] || { echo "FALLO: ya existe $x"; exit 1; }; done
if id "$PROYECTO" >/dev/null 2>&1; then echo "FALLO: ya existe el usuario $PROYECTO"; exit 1; fi
if grep -Rqs "$DOMINIO" /etc/nginx/sites-enabled/; then echo "FALLO: otro sitio ya usa $DOMINIO"; exit 1; fi
nginx -t 2>/dev/null || { echo "FALLO: nginx ya tenía un error antes de empezar. No toqué nada."; exit 1; }

echo ">> A · Usuario y carpeta"
useradd --system --home-dir "$RAIZ" --shell /usr/sbin/nologin "$PROYECTO"
install -d -o "$PROYECTO" -g "$PROYECTO" -m 755 "$RAIZ" "$RAIZ/versiones"
echo "$DOMINIO" > "$RAIZ/dominio"
install -o root -g root -m 755 "$AQUI/desplegar.sh" "$RAIZ/desplegar.sh"
"$RAIZ/desplegar.sh" $SHA

echo ">> B · Sitio sólo por HTTP"
cat > "$SITIO" <<CONF
server {
    listen 80;
    listen [::]:80;
    server_name $DOMINIO;
    location /.well-known/acme-challenge/ { root /var/www/html; }
    location / { return 404; }
}
CONF
ln -s "$SITIO" "$ENLACE"
if ! nginx -t; then rm -f "$ENLACE" "$SITIO"; echo "FALLO: nginx -t no pasó; saqué el sitio nuevo y no recargué nada"; exit 1; fi
systemctl reload nginx

echo ">> C · Certificado"
certbot certonly --webroot -w /var/www/html -d "$DOMINIO" --non-interactive --deploy-hook "systemctl reload nginx"

echo ">> D · Sitio definitivo, con HTTPS"
cp "$SITIO" "/root/$PROYECTO.nginx-http.respaldo"
cat > "$SITIO" <<CONF
# Mapa 3D del Palacio Municipal: sólo archivos, sin servicio propio.
# Carpeta: $RAIZ/actual · despliegue: $RAIZ/desplegar.sh
server {
    server_name $DOMINIO;
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    ssl_certificate /etc/letsencrypt/live/$DOMINIO/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/$DOMINIO/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    access_log /var/log/nginx/$PROYECTO.access.log;
    error_log  /var/log/nginx/$PROYECTO.error.log;

    root $RAIZ/actual;
    index index.html;
    gzip on;
    gzip_vary on;
    gzip_types application/json;

    # dirección provisoria: que no aparezca en los buscadores
    add_header X-Robots-Tag "noindex, nofollow" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    # el navegador pregunta siempre si hay una versión nueva
    add_header Cache-Control "no-cache" always;

    location / { try_files \$uri \$uri/ =404; }
}

server {
    listen 80;
    listen [::]:80;
    server_name $DOMINIO;
    location /.well-known/acme-challenge/ { root /var/www/html; }
    location / { return 301 https://$DOMINIO\$request_uri; }
}
CONF
if ! nginx -t; then
  cp "/root/$PROYECTO.nginx-http.respaldo" "$SITIO"
  nginx -t && systemctl reload nginx
  echo "FALLO: la configuración con HTTPS no compila; quedó la de HTTP"; exit 1
fi
systemctl reload nginx
rm -f "/root/$PROYECTO.nginx-http.respaldo"
for i in 1 2 3 4 5; do [ "$(curl -s -m 10 -o /dev/null -w '%{http_code}' --resolve "$DOMINIO:443:127.0.0.1" "https://$DOMINIO/")" = 200 ] && { echo "LISTO: https://$DOMINIO"; exit 0; }; sleep 1; done
echo "AVISO: el sitio todavía no da 200, revisar /var/log/nginx/$PROYECTO.error.log"; exit 1
