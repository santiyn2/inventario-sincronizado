# Arquitectura del Sistema — Gestión de Inventarios con Sincronización Externa

> Documento vivo. Se actualiza conforme se detectan archivos reales en el repositorio.
> Última auditoría: 2026-11-14.

---

## 1. Visión General

Aplicación de gestión de inventarios que permite CRUD local de productos, con un
proceso de sincronización en segundo plano que consume una API pública
([FakeStoreAPI](https://fakestoreapi.com/products)) para enriquecer y actualizar los datos.

La arquitectura se compone de **3 contenedores Docker**:

```
┌──────────────┐      HTTP (REST)      ┌──────────────┐
│   Frontend   │ ────────────────────▶ │    Backend   │ ──▶ HTTPS ──▶ FakeStoreAPI
│  (React+Vite)│  /api/products etc.   │ (Node+Express)│
└──────────────┘                       └──────┬───────┘
                                              │ TCP 5432
                                       ┌──────▼───────┐
                                       │  PostgreSQL  │
                                       │ inventory_db │
                                       └──────────────┘
```

**Restricción arquitectónica clave:** el Frontend **nunca** se comunica
directamente con FakeStoreAPI ni con la base de datos; solo con la API interna.

---

## 2. Tecnologías Utilizadas

*(Detectadas en `backend/package.json`, `frontend/package.json` y Dockerfiles.)*

### Backend (`/backend`)
| Tecnología | Versión | Rol |
| --- | --- | --- |
| Node.js | 18 (imagen `node:18-alpine`) | Runtime del servidor |
| Express | ^4.18.2 | Framework de la API REST |
| pg (node-postgres) | ^8.11.3 | Cliente PostgreSQL / connection pool |

### Frontend (`/frontend`)
| Tecnología | Versión | Rol |
| --- | --- | --- |
| React | ^18.2.0 | Librería de UI |
| react-dom | ^18.2.0 | Renderizado DOM |
| Vite | ^5.0.10 | Dev server y bundler |
| @vitejs/plugin-react | ^4.2.1 | Integración React con Vite |

### Infraestructura
| Tecnología | Versión | Rol |
| --- | --- | --- |
| Docker / Docker Compose | 3.8 (schema) | Orquestación de contenedores |
| PostgreSQL | 15 (`postgres:15-alpine`) | Base de datos persistente |

---

## 3. Modelo de Datos (PostgreSQL)

Definido en `backend/migrations/001_init_schema.sql`. Base de datos: `inventory_db`.

- **`categories`** — `id` (PK serial), `name` (NOT NULL), `external_name` (categoría de origen de la API externa).
- **`products`** — `id` (PK serial), `external_id` (UNIQUE, id de FakeStoreAPI), `title` (NOT NULL),
  `description`, `price DECIMAL(10,2)` (NOT NULL), `stock` (DEFAULT 0), `image_url`,
  `category_id` (FK → categories), `sync_status` (`LOCAL_ONLY` | `SYNCHRONIZED` | `OUT_OF_SYNC`),
  `created_at`, `updated_at`.
- **`sync_logs`** — `id` (PK serial), `executed_at`, `status` (`SUCCESS` | `PARTIAL` | `FAILED`),
  `records_processed`, `records_updated`, `error_message`.

Índices creados: `idx_products_category_id`, `idx_products_sync_status`, `idx_sync_logs_executed_at`.

Seed inicial: 5 categorías de ejemplo (Electrónica, Ropa, Accesorios, Joyería, Hogar).

---

## 4. Especificación de la API Interna

*(Detectada en `backend/index.js`. Todas las respuestas en JSON.)*

### Health Check
| Método | Ruta | Descripción |
| --- | --- | --- |
| GET | `/health` | Verifica estado del servidor y conexión a BD (`503` si falla). |

### Productos
| Método | Ruta | Payload / Respuesta |
| --- | --- | --- |
| GET | `/api/products` | Lista de productos con `category_name` (JOIN), orden DESC por `id`. `200`. |
| GET | `/api/products/:id` | Detalle de un producto. `404` si no existe. |
| POST | `/api/products` | Body: `{ title*, description, price*, stock*, category_id*, image_url }`. Inserta con `sync_status: LOCAL_ONLY`. `201`. `400` si faltan campos. |
| PUT | `/api/products/:id` | Body: campos opcionales; actualización parcial con `COALESCE`. `404` si no existe. |
| DELETE | `/api/products/:id` | `200` con `{ message }`, `404` si no existe. |

### Sincronización
| Método | Ruta | Descripción |
| --- | --- | --- |
| POST | `/api/sync` | Dispara manualmente el worker de sincronización con FakeStoreAPI y registra el resultado en `sync_logs`. |

### Lógica del Worker de sincronización (`backend/src/sync/worker.js`)
1. `GET https://fakestoreapi.com/products` (configurable con `FAKESTORE_API_URL`).
2. Por cada producto externo: si existe un registro local con ese `external_id` →
   `UPDATE` (title, description, price, image_url, `sync_status = SYNCHRONIZED`);
   si no existe → `INSERT` (stock 0, category fija).
3. Registra en `sync_logs` una entrada con estado `SUCCESS` o `FAILED`.

---

## 5. Decisiones de Diseño y Despliegue Docker

### Separación de contenedores
| Contenedor | Imagen base | Puerto | Volúmenes |
| --- | --- | --- | --- |
| `db` | `postgres:15-alpine` | `${DB_PORT}:5432` | Volumen con nombre `db_data` (persistencia) |
| `backend` | build `./backend` (node:18-alpine) | `${API_PORT}:${API_PORT}` | Bind mount `./backend:/app` (hot-reload) |
| `frontend` | build `./frontend` (node:18-alpine) | `${FRONTEND_PORT}:${FRONTEND_PORT}` | Bind mount `./frontend:/app` (hot-reload) |

### Justificación: portabilidad entre sistemas operativos
- **Aislamiento del runtime:** cada servicio corre sobre la misma imagen base
  (`node:18-alpine`, `postgres:15-alpine`) en Linux, macOS y Windows, eliminando el
  clásico "en mi máquina funciona" por diferencias de versiones de Node/PostgreSQL.
- **Base alpine:** reduce el peso de las imágenes y es idéntica en todos los SO.
- **Volúmenes con nombre (`db_data`):** los datos de PostgreSQL persisten entre
  reinicios de forma independiente del sistema de archivos del host.
- **Variables de entorno desde `.env`:** credenciales y puertos se parametrizan con
  `${DB_USER}`, `${API_PORT}`, etc. Cada integrante define su propio `.env` (copiado de
  `.env.example`), evitando rutas/credenciales hardcodeadas que rompen entre Linux y Windows.
- **Bind mounts:** el código se monta desde el host, así que los cambios hechos en
  cualquier editor se reflejan en el contenedor sin reconstruir.
- **`depends_on`:** el backend espera a que el contenedor de base de datos esté
  levantado antes de iniciar.

---

## 6. Guía de Ejecución Paso a Paso

1. **Requisitos:** Docker Desktop / Docker Engine + Compose instalado.
2. **Clonar el repositorio:**
   ```bash
   git clone https://github.com/santiyn2/inventario-sincronizado.git
   cd inventario-sincronizado
   ```
3. **Configurar variables de entorno** (crear `.env` a partir de `.env.example`):
   ```bash
   cp .env.example .env     # Linux/Mac
   copy .env.example .env   # Windows
   ```
   Variables: `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_PORT`, `API_PORT`, `FRONTEND_PORT`.
4. **Levantar los 3 contenedores:**
   ```bash
   docker compose up --build
   ```
5. **Aplicar el esquema de BD** (primera vez): ejecutar la migración
   `backend/migrations/001_init_schema.sql` contra el contenedor `db`.
6. **Verificar servicios:**
   | Servicio | URL |
   | --- | --- |
   | Frontend | `http://localhost:${FRONTEND_PORT}` (por defecto 8080) |
   | Backend API | `http://localhost:${API_PORT}` (por defecto 3000) |
   | Health check | `http://localhost:${API_PORT}/health` |
7. **Forzar una sincronización:** `POST http://localhost:${API_PORT}/api/sync`.

---

## 7. Riesgos y Pendientes de Auditoría

*(Sección de seguimiento del auditor — se actualiza en cada revisión.)*

- [ ] `POST /api/sync` responde con datos hardcodeados (`records_processed: 20`,
      `records_updated: 5`) en lugar del resultado real del worker; además usa
      `execSync` (proceso bloqueante) para lanzar el worker en lugar de invocar
      la función directamente.
- [ ] El worker inserta productos nuevos con `category_id` fijo (1) y stock 0;
      la categoría no se resuelve con `external_name`.
- [ ] Falta `DB_HOST` en `.env.example` (el backend lo usa en su `Pool`).
- [ ] El estado `OUT_OF_SYNC` definido en el modelo de datos no se usa todavía.
- [ ] No hay cron/temporizador para sincronización automática (opcional según README).
- [ ] Los `Dockerfile` están modificados sin commitear (verificar contenido final).
- [ ] El frontend solo tiene scaffold (`App.jsx`); falta conectar con la API interna.
