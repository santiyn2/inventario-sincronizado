FROM node:18-alpine

WORKDIR /app

# Copiar dependencias primero (optimiza cache de Docker)
COPY package*.json ./
RUN npm install --production

# Copiar código fuente y migraciones
COPY . .

# Exponer puerto
EXPOSE 3000

CMD ["node", "index.js"]