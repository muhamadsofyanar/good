FROM node:24-alpine
WORKDIR /app
COPY ai.mjs digest.mjs schedule.mjs integrations.mjs server.mjs index.html login.html sw.js manifest.webmanifest 192.png 512.png ./
RUN mkdir data && chown node:node data
USER node
EXPOSE 8080
CMD ["node","server.mjs"]
