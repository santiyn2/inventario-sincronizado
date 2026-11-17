# 🚀 Guía de Ejecución del Proyecto

## Requisitos Previos

- Docker Engine >= 20.10
- Docker Compose >= 2.0
- Git
- Node.js >= 18 (opcional, solo para desarrollo local sin Docker)

---

## 📋 Pasos para Ejecutar

### 1. Clonar el repositorio
```bash
git clone https://github.com/santiyn2/inventario-sincronizado.git
cd inventario-sincronizado
```

### 2. Configurar variables de entorno
```bash
# Linux / Mac
cp .env.example .env

# Windows
copy .env.example .env
```

Edita el archivo `.env` si necesitas cambiar valores:
```env
DB_USER=admin
DB_PASSWORD=secret
DB_NAME=inventory_db
DB_PORT=5432
API_PORT=3000
FRONTEND_PORT=8080
```

### 3. Levantar los servicios con Docker
```bash
docker compose up --build
```

Para ejecutar en segundo plano:
```bash
docker compose up --build -d
```

### 4. Verificar que los contenedores estén corriendo
```bash
docker compose ps
```

Deberías ver 3 servicios activos:
- `inventory_db`
- `inventory_backend`
- `inventory_frontend`

### 5. Inicializar la base de datos (automático)
La primera vez que se crea el volumen `db_data`, PostgreSQL ejecuta automáticamente el archivo `backend/migrations/001_init_schema.sql`, que está montado en `/docker-entrypoint-initdb.d`. No hace falta ejecutar ninguna migración a mano.

Si necesitas reiniciar la base de datos desde cero (esto borra los datos), ejecuta:
```bash
docker compose down -v
docker compose up --build
```

### 6. Acceder a la aplicación

| Servicio | URL |
|----------|-----|
| 🌐 Frontend | http://localhost:8080 |
| ⚙️ Backend API | http://localhost:3000 |
| 🗄️ Base de Datos | localhost:5432 |

---

## 🧪 Probar la Aplicación

### 1. Verificar Backend
```bash
curl http://localhost:3000/health
```
Respuesta esperada:
```json
{"status":"ok"}
```

### 2. Listar productos
```bash
curl http://localhost:3000/api/products
```

### 3. Crear producto
```bash
curl -X POST http://localhost:3000/api/products \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Producto de prueba",
    "description": "Descripción de prueba",
    "price": 99.99,
    "stock": 10,
    "category_id": 1
  }'
```

### 4. Forzar sincronización
```bash
curl -X POST http://localhost:3000/api/sync
```

---

## 🐛 Solución de Problemas

### Error: "Connection refused" en el backend
Verifica que la base de datos esté corriendo:
```bash
docker compose ps
docker compose logs db
```

### Error: "Cannot connect to the Docker daemon"
Inicia Docker Desktop o el servicio de Docker:
```bash
sudo systemctl start docker
```

### El frontend no carga productos
Verifica que el backend esté accesible:
```bash
curl http://localhost:3000/api/products
```

### La sincronización no funciona
Revisa los logs del backend, que es donde corre el worker:
```bash
docker compose logs backend
```

---

## 🔧 Desarrollo Local (sin Docker)

### Backend
El backend lee las variables de entorno directamente con `process.env`, así que debes exportarlas en la terminal (no usa `dotenv`):

```bash
cd backend
npm install

export DB_HOST=localhost
export DB_PORT=5432
export DB_USER=admin
export DB_PASSWORD=secret
export DB_NAME=inventory_db
export API_PORT=3000

npm start
```

### Frontend
El frontend es HTML, CSS y JavaScript estático; no tiene `package.json`. Está pensado para servirse con Nginx dentro de Docker, que además hace el proxy de `/api/` hacia el backend. La forma recomendada de ejecutarlo es:

```bash
docker compose up --build frontend
```

---

## 📝 Notas Importantes

1. **Nunca trabajes en la rama `main`** - crea ramas feature:
   ```bash
   git checkout -b feature/nombre-de-tu-tarea
   ```

2. **El frontend solo debe comunicarse con la API interna** - nunca directamente con FakeStoreAPI ni con la base de datos.

3. **La sincronización se ejecuta automáticamente** cada 60 minutos. Puedes cambiar el intervalo con la variable `SYNC_INTERVAL_MS` en `docker-compose.yml` (por defecto `3600000` ms).

4. **Los datos persisten** en el volumen `db_data` de Docker. Para limpiar todo:
   ```bash
   docker compose down -v
   ```

---

## 📚 Recursos Adicionales

- [Documentación de Docker](https://docs.docker.com/)
- [Documentación de Express.js](https://expressjs.com/)
- [Documentación de React](https://react.dev/)
- [FakeStoreAPI](https://fakestoreapi.com/)
- [Documentación de PostgreSQL](https://www.postgresql.org/docs/)
