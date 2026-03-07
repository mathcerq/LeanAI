FROM node:22-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install --omit=dev && npm install tsx

COPY src ./src
COPY tsconfig.json ./

ENV NODE_ENV=production
ENV PORT=3000
ENV APP_STORAGE=postgres

EXPOSE 3000
CMD ["npx", "tsx", "src/infrastructure/config/startServer.ts"]
