FROM node:24-alpine
WORKDIR /app
COPY . .
RUN mkdir -p /data /backup && chown node:node /data /backup
USER node
CMD ["node", "--disable-warning=ExperimentalWarning", "server/server.mjs"]
