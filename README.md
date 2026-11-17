# 📦 Sistema de Gestión de Inventarios con Sincronización Externa

Aplicación de gestión de inventarios que permite registrar, actualizar, consultar y eliminar productos localmente, con un sistema de sincronización en segundo plano que consume una API pública (FakeStoreAPI) para enriquecer y mantener actualizados los datos.

---

## 👥 Equipo y Asignación de Roles

Para garantizar el éxito del proyecto y evitar conflictos en el código, el trabajo se divide en los siguientes roles. Cada integrante debe trabajar en su respectiva rama (ej. `feature/frontend`, `feature/backend-crud`).

### 1. 🎨 Frontend y UI — Responsable: Andrés Felipe Castro

**Objetivo:** construir la interfaz gráfica mediante la cual el usuario final interactuará con el inventario.

**Tareas a realizar:**

- Configurar el proyecto base: inicializar el proyecto (ej. React, Vue, o HTML/CSS/JS) dentro de la carpeta `/frontend`.
- Vistas principales:
  - **Dashboard/Lista:** una tabla o cuadrícula que muestre todos los productos consumiendo `GET /api/products`.
  - **Formularios:** vistas para crear (`POST /api/products`) y editar (`PUT /api/products/:id`) productos.
- Interacciones:
  - Botón para eliminar productos (`DELETE /api/products/:id`).
  - Botón de "Sincronizar ahora" que dispare la ruta `POST /api/sync` y muestre un mensaje de éxito o error al usuario.
- **Restricción:** el frontend solo debe comunicarse con la API interna (Backend), nunca directamente con FakeStoreAPI ni con la base de datos.

### 2. ⚙️ Backend - API Interna (CRUD) — Responsable: Juan Sebastián Laborde Escorcia

**Objetivo:** levantar el servidor local, conectar con PostgreSQL y construir el CRUD interno.

**Tareas a realizar:**

- Configurar el servidor base: inicializar el proyecto (ej. Node.js/Express, Python/FastAPI) en la carpeta `/backend`.
- Conexión a base de datos: configurar la conexión a PostgreSQL utilizando las variables del archivo `.env` (`DB_USER`, `DB_PASSWORD`, etc.).
- Crear el esquema (migraciones/modelos): crear las tablas `categories`, `products` y `sync_logs` según la especificación técnica.
- Desarrollar controladores y endpoints:
  - `GET /api/products`
  - `GET /api/products/:id`
  - `POST /api/products`
  - `PUT /api/products/:id`
  - `DELETE /api/products/:id`

### 3. 🔄 Backend - Sincronización Externa — Responsable: Luis Eduardo Arrieta Caballero

**Objetivo:** desarrollar la lógica de negocio que conecta el sistema local con el mundo exterior (FakeStoreAPI).

**Tareas a realizar:**

- Consumo de API externa: escribir un servicio o módulo en el backend que haga una petición HTTP `GET` a `https://fakestoreapi.com/products`.
- Lógica de sincronización (mapeo de datos):
  - Comparar los productos recibidos con los que ya existen en la base de datos local (usando el `external_id`).
  - Actualizar precios, descripciones o imágenes si hay cambios.
  - Insertar productos nuevos si es necesario.
- Registro de auditoría: cada vez que el proceso corra, debe guardar un registro en la tabla `sync_logs` con la fecha, estado (`SUCCESS`, `PARTIAL` o `FAILED`) y cantidad de registros afectados.
- Endpoints y automatización:
  - Crear el endpoint `POST /api/sync` para forzar este proceso manualmente.
  - Configurar un temporizador con `setInterval` para que la sincronización funcione sola cada 60 minutos (variable `SYNC_INTERVAL_MS`).

### 4. 🚀 DevOps, Arquitectura y Documentación — Responsable: Santiago Escalante Meriño

**Objetivo:** liderar la orquestación técnica, asegurar el despliegue en contenedores y elaborar los diagramas exigidos.

**Tareas a realizar:**

- **Dockerización:** escribir los archivos `Dockerfile` finales para el frontend y el backend, y asegurar que el `docker-compose.yml` levante los 3 contenedores (DB, Back, Front) sin errores en cualquier sistema operativo.
- **Diagramas UML (3 requeridos):** clases (modelo de datos), secuencia (flujo de sincronización) y componentes (contenedores y APIs).
- **Diagramas BPMN (3 requeridos):** mapear los procesos de negocio (CRUD manual, sincronización automática).
- **Informe técnico final:** documentar las decisiones de diseño, las justificaciones (ej. por qué usar Docker para mitigar diferencias de SO) y compilar los prompts en instrucciones dadas a la IA para la construcción del aplicativo, puede usar cualquier tecnología o framework pero no puede usar herramientas nocode o vibecode, tampoco puede solicitar productos completos a la IA, debe construirlos usted, lo que si puede hacer es solicitar ayuda para resolver inquietudes y errores.
- **Guía de ejecución:** documentar cómo levantar el proyecto, configurar variables de entorno, ejecutar migraciones, y desplegar con Docker.
- **Diagramas de arquitectura:** diagramas de componentes, de secuencia y de clases que muestren la estructura del sistema.

---

## 🗄️ Modelo de Datos (PostgreSQL)

El backend utiliza una base de datos PostgreSQL llamada `inventory_db`, con las siguientes tablas base.

### Tabla `categories`

Almacena las categorías del inventario local.

| Campo | Tipo | Restricciones | Descripción |
| --- | --- | --- | --- |
| `id` | `INT` | PK, auto-increment | Identificador único local. |
| `name` | `VARCHAR(100)` | `NOT NULL` | Nombre de la categoría local. |
| `external_name` | `VARCHAR(100)` | `NULL` | Nombre original asignado por la API externa. |

### Tabla `products`

Entidad principal del inventario.

| Campo | Tipo | Restricciones | Descripción |
| --- | --- | --- | --- |
| `id` | `INT` | PK, auto-increment | Identificador local. |
| `external_id` | `INT` | `NULL` | ID original de la API externa (ej. FakeStoreAPI). |
| `title` | `VARCHAR(255)` | `NOT NULL` | Nombre o título del producto. |
| `description` | `TEXT` | `NULL` | Descripción detallada. |
| `price` | `DECIMAL(10,2)` | `NOT NULL` | Precio actual/local del producto. |
| `stock` | `INT` | `NOT NULL`, `DEFAULT 0` | Cantidad disponible en el inventario local. |
| `image_url` | `VARCHAR(500)` | `NULL` | Enlace a la imagen del producto. |
| `category_id` | `INT` | FK → `categories.id` | Categoría asignada. |
| `sync_status` | `ENUM` / `VARCHAR(20)` | Valores: `LOCAL_ONLY`, `SYNCHRONIZED`, `OUT_OF_SYNC` | Estado del registro. |
| `created_at` | `TIMESTAMP` | `DEFAULT NOW()` | Fecha de creación. |
| `updated_at` | `TIMESTAMP` | `DEFAULT NOW()` | Última fecha de modificación. |

### Tabla `sync_logs`

Historial de ejecuciones del proceso de sincronización en segundo plano.

| Campo | Tipo | Restricciones | Descripción |
| --- | --- | --- | --- |
| `id` | `INT` | PK, auto-increment | Identificador del registro log. |
| `executed_at` | `TIMESTAMP` | `DEFAULT NOW()` | Fecha y hora de ejecución. |
| `status` | `VARCHAR(20)` | Valores: `SUCCESS`, `PARTIAL`, `FAILED` | Resultado de la sincronización. |
| `records_processed` | `INT` | — | Cantidad de productos evaluados en el ciclo. |
| `records_updated` | `INT` | — | Cantidad de registros modificados localmente. |
| `error_message` | `TEXT` | `NULL` | Detalle técnico en caso de fallo de red o error de API. |

---

## 🔌 Contrato de la API REST Interna

Todas las respuestas del servidor deben retornar formato JSON y utilizar los códigos de estado HTTP estándar: `200 OK`, `201 Created`, `400 Bad Request`, `404 Not Found` y `500 Internal Server Error`.

### 📦 Productos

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
- **Respuesta `200 OK`:** objeto JSON del producto seleccionado.

#### Crear un producto local

- **Método:** `POST`
- **Ruta:** `/api/products`
- **Cuerpo de la petición (JSON):**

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

- **Respuesta `201 Created`:** objeto del producto recién insertado (con `sync_status: "LOCAL_ONLY"`).

#### Actualizar un producto

- **Método:** `PUT`
- **Ruta:** `/api/products/:id`
- **Cuerpo de la petición (JSON):** campos a actualizar (`title`, `price`, `stock`, `description`, etc.).
- **Respuesta `200 OK`:** objeto actualizado.

#### Eliminar un producto

- **Método:** `DELETE`
- **Ruta:** `/api/products/:id`
- **Respuesta `200 OK`:**

```json
{ "message": "Producto eliminado correctamente" }
```

### 🔄 Sincronización Externa

#### Forzar sincronización manual con FakeStoreAPI

- **Método:** `POST`
- **Ruta:** `/api/sync`
- **Descripción:** desencadena de forma manual el proceso que consulta `https://fakestoreapi.com/products`, actualiza precios o descripciones locales de los productos vinculados y registra la entrada en `sync_logs`. La sincronización también se ejecuta automáticamente cada 60 minutos.
- **Respuesta `200 OK`:** los conteos corresponden a la ejecución real.

```json
{
  "status": "SUCCESS",
  "records_processed": 20,
  "records_updated": 20,
  "executed_at": "2026-10-31T00:00:00Z"
}
```

- **Respuesta `500 Internal Server Error`:** si el worker falla (por ejemplo, porque FakeStoreAPI no responde), se devuelve el mensaje real del error.

---

## 🛠️ Guía de Ejecución Rápida (Para el equipo)

Sigan estos pasos para levantar el proyecto en sus computadoras por primera vez:

### 1. Clonar el repositorio

```bash
git clone https://github.com/santiyn2/inventario-sincronizado.git
cd inventario-sincronizado
```

### 2. Configurar el entorno

Crea una copia del archivo de ejemplo para tus credenciales locales:

```bash
# Linux / Mac
cp .env.example .env

# Windows
copy .env.example .env
```

### 3. Crear una rama para tu trabajo

> **NUNCA trabajes en la rama `main`.**

```bash
git checkout -b feature/nombre-de-tu-tarea
# Ejemplo: git checkout -b feature/frontend-dashboard
```

### 4. Levantar los contenedores con Docker

Asegúrate de tener Docker Desktop iniciado y ejecuta:

```bash
docker compose up --build
```

> Si tu instalación usa la versión clásica, el comando es `docker-compose up --build`.

### 5. Acceder a los servicios

| Servicio | URL |
| --- | --- |
| Frontend | http://localhost:8080 (o el puerto definido) |
| Backend API | http://localhost:3000 (o el puerto definido) |
| Base de Datos | `localhost:5432` |

---

## 📌 Notas Importantes

- **Nunca trabajes en la rama `main`.** Siempre crea una rama feature para tu tarea.
- **El frontend solo debe comunicarse con la API interna (Backend), nunca con FakeStoreAPI ni con la base de datos.**
- **La sincronización se ejecuta automáticamente** cada 60 minutos (configurable en `docker-compose.yml`).
- **Los datos persisten** en el volumen `db_data` de Docker. Para limpiar todo:
  ```bash
  docker compose down -v
  ```
- **El proyecto está documentado** en la carpeta `docs/` con diagramas, especificaciones de API, guía de ejecución y el informe técnico completo.
- **Todas las decisiones de diseño están documentadas** en el `README.md` y en los diagramas UML/BPMN.
- **El uso de IA para generación de código está penalizado**, por lo que todo el código debe ser construido por el equipo.
- **Los criterios de evaluación** están disponibles en el documento de evaluación (no incluido aquí).
- **El plazo de entrega es el 17 de Noviembre**.

---

## 📚 Recursos Adicionales

- [Documentación de Docker](https://docs.docker.com/)
- [Documentación de Express.js](https://expressjs.com/)
- [Documentación de React](https://react.dev/)
- [FakeStoreAPI](https://fakestoreapi.com/)
- [Documentación de PostgreSQL](https://www.postgresql.org/docs/)
- [Documentación de Docker Compose](https://docs.docker.com/compose/)
