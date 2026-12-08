# Build a partir da raiz do repositório (precisa da pasta shared/):
#   docker build -f api/Dockerfile .
FROM node:22-alpine
WORKDIR /app
COPY shared ./shared
COPY api/package.json api/package-lock.json ./api/
RUN cd api && npm ci --omit=dev
COPY api/src ./api/src
WORKDIR /app/api
ENV NODE_ENV=production PORT=3000
EXPOSE 3000
USER node
CMD ["node", "src/servidor.js"]
