FROM node:18-alpine

WORKDIR /app

# Copiamos primero las dependencias para aprovechar la caché
COPY package*.json ./
RUN npm install --production

COPY . .

EXPOSE 3000

CMD ["node", "index.js"]