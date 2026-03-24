FROM node:20-slim AS builder

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:20-slim

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --production
COPY --from=builder /app/build ./build

ENV PORT=3000
ENV NODE_ENV=production
EXPOSE 3000

CMD ["node", "build"]
