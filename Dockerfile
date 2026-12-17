FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY server.js db.js puestos.json ./
COPY public ./public
ENV DATA_DIR=/data TZ=America/Argentina/Buenos_Aires
EXPOSE 3000
CMD ["node", "server.js"]
