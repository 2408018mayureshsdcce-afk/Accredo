FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev --omit=optional

COPY . .

EXPOSE 5000

ENV NODE_ENV=production
ENV PORT=5000
ENV SKIP_STARTUP_SYNC=true

CMD ["sh", "-c", "npm run db:migrate && npm start"]
