FROM harbor-docker.payoneer.com/whitelist/node@sha256:0c0f665373f997d745ceed84f80f43d112a79407a702b5d4903f69005d9eabc3

WORKDIR /app

ENV NODE_ENV=production
ENV HOSTNAME=0.0.0.0
ENV PORT=3000
ENV VELERO_UI_STATIC_DIR=/app/frontend

COPY apps/velero-ui/dist ./frontend

COPY .docker/api/main.js ./api/main.js
COPY .docker/api/node_modules ./api/node_modules

RUN chown -R node:node /app

USER node

EXPOSE 3000

CMD ["node", "api/main.js"]
