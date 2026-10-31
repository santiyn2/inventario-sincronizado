# Inventario Sincronizado

Aplicación de gestión de inventarios con sincronización periódica contra una API pública de productos (**FakeStoreAPI**). El sistema permite registrar, actualizar, consultar y eliminar productos en una base de datos local, mientras un proceso en segundo plano complementa y actualiza precios, descripciones e imágenes desde la API externa.

Proyecto académico — Arquitectura de Software (UCC).
**Entrega:** 17 de noviembre · **Equipos:** 4 personas.

---

## 1. Objetivo y alcance

| En alcance | Fuera de alcance |
| --- | --- |
| CRUD completo de productos (API REST + interfaz web) | Autenticación / roles de usuario |
| Sincronización manual y periódica con FakeStoreAPI | Pagos, facturación o gestión de pedidos |
| Historial de sincronizaciones (`sync_logs`) | Multi-bodega o multi-tenant |
| Despliegue con Docker (backend, frontend y base de datos separados) | Aplicaciones móviles |
| Documentación técnica (arquitectura, UML, BPMN, API, guía, informe) | Integraciones con otras APIs |

**Objetivo general:** demostrar buenas prácticas de arquitectura, separación de responsabilidades, organización del código y documentación de un sistema distribuido sencillo.

---

## 2. Equipo y responsabilidades

| Rol | Integrante | Responsabilidad principal |
| --- | --- | --- |
| Backend CRUD | Juancho | Conexión a PostgreSQL, esquema de datos y endpoints `/api/products`. |
| Backend Worker / Sincronización | Lucho | Cliente de FakeStoreAPI, endpoint `POST /api/sync`, proceso periódico en segundo plano y `sync_logs`. |
| Frontend | Andrés | Vistas de listado, detalle y formularios; consumo de la API y botón de sincronización manual. |
| DevOps, Arquitectura y Documentación | *(completar)* | Docker Compose, diagramas, especificación de API, informe técnico y prompts de IA. |

> Cada integrante es responsable de probar su parte y de dejar evidencia (capturas, colección de requests, logs) para el informe.

---

## 3. Stack de referencia

El equipo puede cambiar cualquier tecnología, siempre que quede justificada en el informe técnico y se mantenga la separación en tres contenedores.

| Capa | Tecnología propuesta |
| --- | --- |
| Base de datos | PostgreSQL 15 |
| Backend | Node.js 20 + Express + `pg` |
| Sincronización | Worker con `node-cron` / `setInterval` dentro del backend |
| Frontend | React + Vite (alternativa: HTML/CSS/JS servido con Nginx) |
| Contenedores | Docker + Docker Compose |

### Arquitectura de despliegue

```mermaid
flowchart LR
    U[Usuario / Navegador] -->|HTTP :8080| FE[Frontend<br/>contenedor]
    FE -->|REST /api| BE[Backend API<br/>contenedor :3000]
    BE -->|SQL :5432| DB[(PostgreSQL<br/>inventory_db)]
    BE -->|HTTPS| FS[FakeStoreAPI<br/>API externa]
    W[Worker de sincronización] -->|consulta periódica| FS
    W -->|actualiza productos y logs| DB
```

> El worker puede ejecutarse como proceso dentro del contenedor del backend o como un servicio independiente. La decisión debe documentarse.

---

## 4. Estado actual del repositorio

| Elemento | Estado |
| --- | --- |
| Estructura de carpetas (`backend/`, `frontend/`) | ✅ Creada |
| `docker-compose.yml` base | ✅ Creado |
| `.env.example` | ✅ Creado |
| Dockerfiles de backend y frontend | ⚠️ Vacíos — deben implementarse |
| Código de backend, frontend y worker | ⚠️ Pendiente |
| Documentación (UML, BPMN, API, informe) | ⚠️ Pendiente |

> **Importante:** mientras los Dockerfiles estén vacíos, `docker compose up --build` fallará. Los pasos de la sección 7 aplican una vez cada rol haya implementado su parte.

---

## 5. Requisitos previos

- Git
- Docker Engine 24+ y Docker Compose v2 (`docker compose version`)
- Opcional para desarrollo sin Docker: Node.js 20+ y npm
- Cliente para probar la API: `curl`, Postman o Insomnia

---

## 6. Cómo empezar (guía rápida)

### 6.1 Clonar y configurar

```bash
git clone https://github.com/santiyn2/inventario-sincronizado.git
cd inventario-sincronizado
cp .env.example .env
```

Edita `.env` si algún puerto está ocupado. **No subas `.env` al repositorio.**

### 6.2 Levantar el entorno completo

```bash
docker compose up --build -d
docker compose ps
```

Servicios esperados:

| Servicio | URL |
| --- | --- |
| Frontend | http://localhost:8080 |
| API interna | http://localhost:3000/api |
| PostgreSQL | `localhost:5432` (solo para inspección local) |

### 6.3 Verificar que la API responde

```bash
curl http://localhost:3000/api/products
```

### 6.4 Ejecutar una sincronización manual

```bash
curl -X POST http://localhost:3000/api/sync
```

Debe responder con un JSON similar a:

```json
{
  "status": "SUCCESS",
  "records_processed": 20,
  "records_updated": 5,
  "executed_at": "2026-10-31T00:00:00Z"
}
```

### 6.5 Detener y reiniciar

```bash
# Detener contenedores (conserva datos)
docker compose down

# Detener y borrar la base de datos (reinicio limpio)
docker compose down -v
```

### 6.6 Desarrollo local sin Docker (opcional)

```bash
# Solo la base de datos en Docker
docker compose up -d db

# Backend
cd backend
npm install
npm run dev

# Frontend (otra terminal)
cd frontend
npm install
npm run dev
```

> Al ejecutar el backend fuera de Docker, la conexión a la base de datos debe apuntar a `localhost:5432` en lugar de `db:5432`. Usa variables de entorno, no valores hardcodeados.

---

## 7. Variables de entorno

Archivo de referencia: `.env.example`.

| Variable | Valor por defecto | Descripción |
| --- | --- | --- |
| `DB_USER` | `admin` | Usuario de PostgreSQL. |
| `DB_PASSWORD` | `secret` | Contraseña de PostgreSQL (cambiar en entornos reales). |
| `DB_NAME` | `inventory_db` | Nombre de la base de datos. |
| `DB_PORT` | `5432` | Puerto publicado en el host. El backend debe conectarse internamente a `db:5432`. |
| `API_PORT` | `3000` | Puerto del backend. |
| `FRONTEND_PORT` | `8080` | Puerto del frontend. |

Variables previstas al implementar el worker (agregar a `.env.example` cuando existan):

| Variable | Valor sugerido | Descripción |
| --- | --- | --- |
| `FAKESTORE_API_URL` | `https://fakestoreapi.com` | URL base de la API externa. |
| `SYNC_INTERVAL_MINUTES` | `5` | Intervalo del proceso automático. |
| `SYNC_TIMEOUT_MS` | `10000` | Tiempo máximo de espera por request externo. |

---

## 8. Estructura esperada del repositorio

```text
inventario-sincronizado/
├── backend/
│   ├── src/
│   │   ├── config/          # Conexión a PostgreSQL y variables de entorno
│   │   ├── controllers/     # Lógica de los endpoints
│   │   ├── routes/          # Definición de rutas /api
│   │   ├── services/        # Reglas de negocio y cliente FakeStoreAPI
│   │   ├── jobs/            # Worker de sincronización periódica
│   │   └── db/              # Esquema, migraciones y seeds
│   ├── Dockerfile
│   └── package.json
├── frontend/
│   ├── src/
│   ├── Dockerfile
│   └── package.json
├── docs/
│   ├── arquitectura/        # Diagramas de arquitectura y despliegue
│   ├── uml/                 # 3 diagramas UML
│   ├── bpmn/                # 3 diagramas BPMN
│   ├── api/                 # OpenAPI / especificación de la API
│   └── prompts/             # Registro de prompts usados con IA
├── docker-compose.yml
├── .env.example
└── README.md
```

> Ajusta la estructura si el stack cambia, pero mantén la separación por responsabilidades y actualiza este README.

---

## 9. Modelo de datos interno (PostgreSQL)

Base de datos: **`inventory_db`**.

### 9.1 Tabla `categories`

Almacena las categorías del inventario local.

| Campo | Tipo | Restricciones | Descripción |
| --- | --- | --- | --- |
| `id` | `INT` | PK, autoincremental | Identificador único local. |
| `name` | `VARCHAR(100)` | `NOT NULL` | Nombre de la categoría local. |
| `external_name` | `VARCHAR(100)` | `NULL` | Nombre original asignado por la API externa. |

### 9.2 Tabla `products`

Entidad principal del inventario.

| Campo | Tipo | Restricciones | Descripción |
| --- | --- | --- | --- |
| `id` | `INT` | PK, autoincremental | Identificador local. |
| `external_id` | `INT` | `NULL` | ID original de la API externa (FakeStoreAPI). |
| `title` | `VARCHAR(255)` | `NOT NULL` | Nombre o título del producto. |
| `description` | `TEXT` | `NULL` | Descripción detallada. |
| `price` | `DECIMAL(10,2)` | `NOT NULL`, `>= 0` | Precio actual/local. |
| `stock` | `INT` | `NOT NULL`, `DEFAULT 0`, `>= 0` | Cantidad disponible localmente. |
| `image_url` | `VARCHAR(500)` | `NULL` | Enlace a la imagen del producto. |
| `category_id` | `INT` | FK → `categories.id` | Categoría asignada. |
| `sync_status` | `VARCHAR(20)` | `NOT NULL`, `DEFAULT 'LOCAL_ONLY'` | `LOCAL_ONLY`, `SYNCHRONIZED` u `OUT_OF_SYNC`. |
| `created_at` | `TIMESTAMP` | `DEFAULT NOW()` | Fecha de creación. |
| `updated_at` | `TIMESTAMP` | `DEFAULT NOW()` | Última modificación (actualizar en cada `UPDATE`). |

Restricciones e índices recomendados:

- `UNIQUE (external_id)` cuando `external_id IS NOT NULL` (índice único parcial).
- Índice sobre `category_id`.
- `CHECK (sync_status IN ('LOCAL_ONLY', 'SYNCHRONIZED', 'OUT_OF_SYNC'))`.
- `CHECK (price >= 0)` y `CHECK (stock >= 0)`.

### 9.3 Tabla `sync_logs`

Historial de ejecuciones del proceso de sincronización.

| Campo | Tipo | Restricciones | Descripción |
| --- | --- | --- | --- |
| `id` | `INT` | PK, autoincremental | Identificador del log. |
| `executed_at` | `TIMESTAMP` | `DEFAULT NOW()` | Fecha y hora de ejecución. |
| `status` | `VARCHAR(20)` | `NOT NULL` | `SUCCESS`, `PARTIAL` o `FAILED`. |
| `records_processed` | `INT` | `DEFAULT 0` | Productos evaluados en el ciclo. |
| `records_updated` | `INT` | `DEFAULT 0` | Registros modificados localmente. |
| `error_message` | `TEXT` | `NULL` | Detalle técnico en caso de fallo. |

### 9.4 Diagrama entidad-relación

```mermaid
erDiagram
    categories ||--o{ products : "agrupa"
    categories {
        int id PK
        varchar name
        varchar external_name
    }
    products {
        int id PK
        int external_id
        varchar title
        text description
        decimal price
        int stock
        varchar image_url
        int category_id FK
        varchar sync_status
        timestamp created_at
        timestamp updated_at
    }
    sync_logs {
        int id PK
        timestamp executed_at
        varchar status
        int records_processed
        int records_updated
        text error_message
    }
```

> `sync_logs` no tiene relación directa con `products`: registra ejecuciones globales del proceso.

---

## 10. Contrato de la API REST interna

**Base URL:** `http://localhost:3000/api`
**Formato:** JSON en solicitudes y respuestas (`Content-Type: application/json`).
**Códigos:** `200 OK`, `201 Created`, `400 Bad Request`, `404 Not Found`, `500 Internal Server Error`.

Formato de error acordado:

```json
{
  "error": "Descripción legible del error"
}
```

### 10.1 Productos

#### Listar todos los productos

- **Método:** `GET`
- **Ruta:** `/api/products`
- **Respuesta `200 OK`:**

```json
[
  {
    "id": 1,
    "external_id": 3,
    "title": "Mens Casual Slim Fit",
    "description": "Great outerwear jackets for Spring/Autumn/Winter...",
    "price": 55.99,
    "stock": 15,
    "image_url": "https://fakestoreapi.com/img/71z3kpMAYsL._AC_UY879_.jpg",
    "category_id": 2,
    "sync_status": "SYNCHRONIZED",
    "updated_at": "2026-10-31T00:00:00Z"
  }
]
```

#### Obtener detalle de un producto

- **Método:** `GET`
- **Ruta:** `/api/products/:id`
- **Respuesta `200 OK`:** objeto JSON del producto.
- **Errores:** `400` si el `id` no es numérico; `404` si no existe.

#### Crear un producto local

- **Método:** `POST`
- **Ruta:** `/api/products`
- **Cuerpo:**

```json
{
  "title": "Nuevo Producto Local",
  "description": "Descripción del producto",
  "price": 25.50,
  "stock": 10,
  "category_id": 1,
  "image_url": "https://via.placeholder.com/150"
}
```

- **Respuesta `201 Created`:** producto insertado con `sync_status: "LOCAL_ONLY"` y `external_id: null`.
- **Validaciones:** `title` obligatorio y no vacío; `price` numérico `>= 0`; `stock` entero `>= 0`; `category_id` debe existir.

#### Actualizar un producto

- **Método:** `PUT`
- **Ruta:** `/api/products/:id`
- **Cuerpo:** campos a actualizar (`title`, `description`, `price`, `stock`, `image_url`, `category_id`).
- **Respuesta `200 OK`:** objeto actualizado con `updated_at` renovado.
- **Regla:** si el producto tiene `external_id`, al modificarse localmente pasa a `sync_status: "OUT_OF_SYNC"`.
- **Errores:** `400` datos inválidos; `404` producto inexistente.

#### Eliminar un producto

- **Método:** `DELETE`
- **Ruta:** `/api/products/:id`
- **Respuesta `200 OK`:**

```json
{ "message": "Producto eliminado correctamente" }
```

- **Errores:** `404` si no existe.

### 10.2 Sincronización externa

#### Forzar sincronización manual

- **Método:** `POST`
- **Ruta:** `/api/sync`
- **Descripción:** consulta `https://fakestoreapi.com/products`, actualiza los productos locales vinculados (`external_id`) y registra la ejecución en `sync_logs`.
- **Respuesta `200 OK`:**

```json
{
  "status": "SUCCESS",
  "records_processed": 20,
  "records_updated": 5,
  "executed_at": "2026-10-31T00:00:00Z"
}
```

- **Errores:** `500` si la API externa no responde o falla la base de datos (la ejecución debe quedar registrada como `FAILED`).

### 10.3 Endpoints complementarios (opcionales)

No forman parte del contrato mínimo, pero facilitan el frontend y la verificación. Si se implementan, deben documentarse en la especificación de API.

| Método | Ruta | Uso |
| --- | --- | --- |
| `GET` | `/api/categories` | Poblar el selector de categorías del formulario. |
| `GET` | `/api/sync/logs` | Mostrar el historial de sincronizaciones. |
| `GET` | `/health` | Verificación de salud del backend (útil para Docker). |

---

## 11. Reglas de negocio y sincronización

### 11.1 Estados de `sync_status`

| Estado | Significado | Cuándo se asigna |
| --- | --- | --- |
| `LOCAL_ONLY` | Producto creado localmente, sin vínculo externo. | Al crear un producto sin `external_id`. |
| `SYNCHRONIZED` | Datos locales alineados con la API externa. | Al importar o actualizar correctamente desde la API. |
| `OUT_OF_SYNC` | Existen diferencias locales pendientes de resolver. | Al editar localmente un producto con `external_id`, o si la sincronización falla para ese registro. |

### 11.2 Lógica del ciclo de sincronización

1. Obtener todos los productos de `https://fakestoreapi.com/products` con timeout y manejo de errores.
2. Para cada producto externo, buscar el producto local por `external_id`.
3. Si existe, comparar `price`, `description` e `image_url`:
   - Si hay diferencias, actualizar esos campos, renovar `updated_at` y marcar `SYNCHRONIZED`.
   - Si no hay diferencias, no modificar el registro.
4. **No sobrescribir** `title`, `stock` ni `category_id` locales: `stock` es información propia del inventario y el resto se administra localmente.
5. Registrar la ejecución en `sync_logs` con contadores y estado.
6. Si un producto externo no tiene equivalente local, no se importa por defecto; la importación automática es una extensión opcional que debe documentarse si se implementa.

### 11.3 Categorías

- La API externa entrega la categoría como texto (`"men's clothing"`, `"jewelery"`, etc.).
- Mapear por `categories.external_name`; si no existe la categoría, crearla con `external_name` y un `name` legible.
- `category_id` es obligatorio en `products`; el seed inicial debe incluir al menos las categorías de FakeStoreAPI.

### 11.4 Contadores y estado del log

| Campo | Cálculo |
| --- | --- |
| `records_processed` | Cantidad de productos evaluados (recibidos de la API externa). |
| `records_updated` | Cantidad de filas locales efectivamente modificadas. |
| `status` | `SUCCESS` si todo el ciclo termina bien; `PARTIAL` si algunos registros fallan; `FAILED` si no se pudo completar el ciclo. |
| `error_message` | Detalle del error (timeout, HTTP 5xx, error SQL, etc.). |

### 11.5 Proceso periódico

- Ejecutar el worker al iniciar el backend y luego cada `SYNC_INTERVAL_MINUTES` (sugerido: 5 minutos).
- Evitar ejecuciones solapadas: si el ciclo anterior sigue en curso, omitir el nuevo.
- Cada ejecución (manual o automática) debe generar exactamente un registro en `sync_logs`.
- El worker no debe tumbar el backend si la API externa falla: registrar el error y continuar.

---

## 12. Flujo de trabajo con Git

- Ramas por funcionalidad: `feat/backend-crud`, `feat/sync-worker`, `feat/frontend`, `docs/arquitectura`.
- Pull Request hacia `main` con al menos una revisión de otro integrante.
- Commits descriptivos (Conventional Commits): `feat:`, `fix:`, `docs:`, `chore:`, `test:`.
- No subir `.env`, credenciales, `node_modules/` ni artefactos de build.
- Ejecutar `docker compose up --build` desde un clon limpio antes de cada entrega.

---

## 13. Plan de trabajo sugerido

| Semana | Fechas | Entregable |
| --- | --- | --- |
| 1 | 31 oct – 6 nov | Esquema de BD, CRUD de productos y primeras vistas del frontend. |
| 2 | 7 – 12 nov | Worker de sincronización, `sync_logs`, integración frontend–API, Dockerfiles funcionales. |
| 3 | 13 – 15 nov | Diagramas UML/BPMN, especificación OpenAPI, guía de ejecución y pruebas integrales. |
| 4 | 16 – 17 nov | Informe técnico, registro de prompts de IA, ensayo de despliegue y entrega. |

---

## 14. Documentación obligatoria

| Documento | Contenido mínimo | Responsable |
| --- | --- | --- |
| Diagramas de arquitectura | Vista de contenedores/componentes y flujo de datos. | DevOps |
| 3 diagramas UML | Modelo de datos (clases/ER), secuencia de sincronización y despliegue. | DevOps + Backend |
| Especificación de API | Endpoints, parámetros, cuerpos, respuestas y errores (preferible OpenAPI/Swagger). | Backend |
| Guía de ejecución | Requisitos, variables de entorno, comandos Docker y solución de problemas (este README). | DevOps |
| 3 diagramas BPMN | Alta de producto, actualización/eliminación y sincronización (manual y automática). | DevOps + Frontend |
| Informe técnico | Decisiones de diseño, tecnologías, dificultades, aprendizajes y evidencias. | Todos |
| Registro de prompts IA | Instrucciones usadas y ajustes realizados por el equipo. | Todos |

---

## 15. Checklist de entrega

- [ ] `docker compose up --build` funciona desde un clon limpio (sin pasos manuales ocultos).
- [ ] Contenedores separados para backend, frontend y base de datos.
- [ ] CRUD de productos completo con códigos HTTP correctos.
- [ ] Sincronización manual (`POST /api/sync`) funcional y registrada en `sync_logs`.
- [ ] Sincronización periódica activa y configurable.
- [ ] Frontend consume la API, permite crear/editar/eliminar y ejecutar la sincronización.
- [ ] Estados `LOCAL_ONLY`, `SYNCHRONIZED` y `OUT_OF_SYNC` visibles y coherentes.
- [ ] Documentación completa (arquitectura, 3 UML, 3 BPMN, API, guía, informe, prompts).
- [ ] Sin credenciales ni archivos `.env` en el repositorio.
- [ ] README actualizado con la realidad del proyecto.

---

## 16. Uso de IA

Permitido: resolver dudas, explicar conceptos, diagnosticar errores y revisar fragmentos de código.

No permitido: solicitar a la IA productos completos o generar el aplicativo de forma automática. El código debe ser construido y comprendido por el equipo. Registrar en `docs/prompts/` cada prompt relevante y cómo se aplicó la respuesta.

> El uso indebido de IA para generar código será penalizado según los criterios de evaluación.

---

## 17. Solución de problemas

| Problema | Causa probable | Solución |
| --- | --- | --- |
| `port is already allocated` | Puerto ocupado en el host. | Cambiar el puerto en `.env` o detener el proceso que lo usa (`ss -lptn 'sport = :3000'`). |
| El backend no conecta a la BD | La BD aún no está lista o el host es incorrecto. | Verificar `docker compose ps`; dentro de Docker usar host `db` y puerto `5432`. |
| `docker compose up` falla al construir | Dockerfiles vacíos o dependencias sin instalar. | Implementar los Dockerfiles y verificar el `package.json`. |
| La sincronización responde `FAILED` | Sin acceso a internet, timeout o API externa caída. | Revisar `sync_logs.error_message`, la conectividad y el timeout configurado. |
| Cambios invisibles en la BD | Volumen persistente con datos anteriores. | `docker compose down -v` para reiniciar desde cero (destruye datos). |
| CORS bloquea el frontend | Origen no permitido en el backend. | Habilitar CORS para el origen del frontend. |

---

## 18. Enlaces de referencia

- FakeStoreAPI: https://fakestoreapi.com/docs
- PostgreSQL 15: https://www.postgresql.org/docs/15/
- Docker Compose: https://docs.docker.com/compose/
- Repositorio: https://github.com/santiyn2/inventario-sincronizado
