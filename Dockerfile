# LuTug Web — static single-file app, siap untuk Coolify (Dockerfile build pack)
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY index.html /usr/share/nginx/html/index.html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1/ >/dev/null 2>&1 || exit 1
COPY sw.js manifest.webmanifest 192.png 512.png /usr/share/nginx/html/
