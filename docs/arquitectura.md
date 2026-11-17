# Arquitectura del Sistema — Gestión de Inventarios con Sincronización Externa

**Proyecto:** Aplicación de Gestión de Inventarios con Sincronización a una API Externa  
**Curso:** Arquitectura de Software  
**Fecha:** 14 de noviembre de 2026

**Equipo y roles oficiales:**

| Integrante | Rol | Responsabilidad principal |
| --- | --- | --- |
| Andrés Felipe Castro | Frontend y UI | Construir la interfaz gráfica, los formularios y las vistas que consumen la API interna. |
| Juan Sebastián Laborde Escorcia | Backend - API Interna (CRUD) | Diseñar la base de datos, levantar el servidor y exponer los endpoints REST de productos. |
| Luis Eduardo Arrieta Caballero | Backend - Sincronización Externa | Desarrollar el worker que consulta FakeStoreAPI y actualiza la base de datos local. |
| Santiago Escalante Meriño | DevOps, Arquitectura y Documentación | Dockerfiles, `docker-compose.yml`, orquestación de contenedores, diagramas UML/BPMN y documentación. |

---

## 1. Objetivo y alcance

El sistema permite **registrar, consultar, actualizar y eliminar** productos de un
inventario local. Además, un proceso de **sincronización** consulta una API pública
(FakeStoreAPI) para traer precios, descripciones e imágenes y mantener la base de
datos local actualizada.

El sistema se compone de **tres contenedores Docker** (frontend, backend y base de
datos) y consume un servicio externo por Internet. La interfaz **solo** se comunica
con la API interna del backend; nunca accede directamente a la base de datos ni a
FakeStoreAPI.

---

## 2. Tecnologías utilizadas y decisiones de diseño

### 2.1 Tecnologías

| Capa | Tecnología | Para qué se usa |
| --- | --- | --- |
| Frontend | HTML5, CSS3 y JavaScript básico (`fetch`) | Formularios, tabla de productos y llamadas a la API interna |
| Servidor web | Nginx (`nginx:alpine`) | Sirve los archivos estáticos y reenvía `/api/` al backend |
| Backend | Node.js 18 + Express | API REST interna y conexión con PostgreSQL |
| Base de datos | PostgreSQL 15 | Almacenamiento de productos, categorías y registros de sincronización |
| Sincronización | Worker de Node.js | Consulta FakeStoreAPI y actualiza la base local |
| Contenedores | Docker y Docker Compose | Empaquetar y ejecutar los tres servicios juntos |
| API externa | FakeStoreAPI | Datos públicos de productos (precio, descripción, imagen) |

### 2.2 ¿Por qué usamos estas herramientas?

- **HTML, CSS y JavaScript básico:** son suficientes para el alcance del proyecto y
  permiten entender con claridad cómo el navegador se comunica con una API REST.
- **Nginx:** es un servidor web liviano. Sirve los archivos del frontend y, además,
  actúa como *proxy*: las peticiones a `/api/...` las reenvía al backend. Así el
  navegador habla con un solo origen (`http://localhost:8080`) y **no aparecen
  problemas de CORS**.
- **Node.js + Express:** permiten crear endpoints REST con poco código y el mismo
  lenguaje (JavaScript) que el frontend.
- **PostgreSQL:** es una base de datos relacional que garantiza integridad de los
  datos (claves primarias, claves foráneas y transacciones).
- **Docker:** evita el clásico problema *"en mi máquina funciona"*. Las imágenes son
  las mismas sin importar si el integrante usa Linux, Windows o macOS. Las
  credenciales y puertos se definen en un archivo `.env`, no dentro del código.

### 2.3 ¿Cómo se comunican los contenedores?

| Origen | Destino | Cómo |
| --- | --- | --- |
| Navegador | Frontend | `http://localhost:8080` (puerto del host) |
| Frontend (Nginx) | Backend | `http://backend:3000` (proxy de `/api/`) |
| Backend / Worker | Base de datos | `db:5432` (nombre del servicio en la red de Docker) |
| Backend / Worker | FakeStoreAPI | HTTPS a `https://fakestoreapi.com` |

Docker Compose crea una red interna donde cada servicio se identifica por su
**nombre** (`db`, `backend`, `frontend`). Por eso el backend puede usar `DB_HOST=db`.

---

## 3. Diagrama de arquitectura (contenedores)

```mermaid
flowchart LR
    U[Usuario<br/>Navegador] -->|HTTP :8080| F[Frontend<br/>Nginx + HTML/CSS/JS]

    subgraph Backend["Contenedor Backend"]
        B[API Express<br/>:3000]
        W[Worker de sincronización]
    end

    F -->|/api/...| B
    B -->|SQL :5432| D[(PostgreSQL<br/>inventory_db)]
    W -->|SQL| D
    B -->|ejecuta| W
    W -->|HTTPS GET| E[FakeStoreAPI<br/>API externa]
```

**Lectura del diagrama:** el usuario solo ve el frontend. Nginx entrega la página y
reenvía las peticiones `/api/` al backend. El backend atiende el CRUD y ejecuta el
worker cuando el usuario pide sincronizar o cuando se cumple el intervalo
automático; el worker consulta FakeStoreAPI y escribe en PostgreSQL.

---

## 4. Modelo de datos

La base de datos `inventory_db` tiene tres tablas:

| Tabla | Función | Campos principales |
| --- | --- | --- |
| `categories` | Categorías del inventario | `id`, `name`, `external_name` |
| `products` | Productos del inventario | `id`, `external_id`, `title`, `description`, `price`, `stock`, `image_url`, `category_id`, `sync_status` |
| `sync_logs` | Historial de sincronizaciones | `id`, `executed_at`, `status`, `records_processed`, `records_updated`, `error_message` |

- `products.category_id` es clave foránea hacia `categories.id`.
- `products.external_id` guarda el id del producto en FakeStoreAPI; gracias a él se
  evita duplicar productos durante la sincronización.
- `products.sync_status` puede ser `LOCAL_ONLY` (creado en la app),
  `SYNCHRONIZED` (vino de la API externa) o `OUT_OF_SYNC`.
- `sync_logs` es independiente (no tiene clave foránea); solo registra cada ejecución.

---

## 5. Especificación de la API interna

Todas las respuestas son JSON. El frontend accede a estas rutas a través de Nginx
(`/api/...`).

| Método | Ruta | Recibe | Responde |
| --- | --- | --- | --- |
| `GET` | `/api/products` | Nada | `200` lista de productos (incluye `category_name`) |
| `GET` | `/api/products/:id` | `id` en la URL | `200` producto · `404` si no existe |
| `POST` | `/api/products` | `{ title, description, price, stock, category_id, image_url }` | `201` producto creado · `400` si faltan campos obligatorios |
| `PUT` | `/api/products/:id` | `id` en la URL + campos a cambiar | `200` producto actualizado · `404` si no existe |
| `DELETE` | `/api/products/:id` | `id` en la URL | `200 { message }` · `404` si no existe |
| `POST` | `/api/sync` | Nada | `200 { status, records_processed, records_updated, executed_at }` · `409` si ya hay una en curso · `500` si falla |
| `GET` | `/health` | Nada | `200 { status: "ok" }` · `503` si la base de datos no responde |

**Campos obligatorios al crear:** `title`, `price`, `stock` y `category_id`.
Los productos creados desde la interfaz se guardan con `sync_status = LOCAL_ONLY`.

---

## 6. Diagramas UML

### 6.1 Diagrama de clases (modelo de datos)

```mermaid
classDiagram
    class Category {
        int id
        string name
        string external_name
    }

    class Product {
        int id
        int external_id
        string title
        string description
        decimal price
        int stock
        string image_url
        int category_id
        string sync_status
        datetime created_at
        datetime updated_at
    }

    class SyncLog {
        int id
        datetime executed_at
        string status
        int records_processed
        int records_updated
        string error_message
    }

    Category "1" --> "0..*" Product : contiene
```

### 6.2 Diagrama de secuencia — crear y consultar un producto

```mermaid
sequenceDiagram
    actor Usuario
    participant F as Frontend (JS)
    participant B as Backend (Express)
    participant D as PostgreSQL

    Usuario->>F: Llena el formulario y pulsa Guardar
    F->>B: POST /api/products (JSON)
    B->>D: INSERT INTO products
    D-->>B: Producto creado
    B-->>F: 201 Created
    F->>B: GET /api/products
    B->>D: SELECT de productos
    D-->>B: Lista de productos
    B-->>F: 200 OK (JSON)
    F-->>Usuario: Pinta la tabla
```

### 6.3 Diagrama de secuencia — sincronización con FakeStoreAPI

```mermaid
sequenceDiagram
    actor Usuario
    participant F as Frontend
    participant B as Backend
    participant W as Worker
    participant D as PostgreSQL
    participant E as FakeStoreAPI

    Usuario->>F: Clic en "Sincronizar ahora"
    F->>B: POST /api/sync
    B->>W: Ejecuta worker.js
    W->>E: GET /products
    E-->>W: JSON con productos

    loop Por cada producto externo
        W->>D: Busca por external_id
        alt Ya existe
            W->>D: UPDATE del producto
        else No existe
            W->>D: INSERT del producto
        end
    end

    W->>D: INSERT INTO sync_logs
    B-->>F: 200 OK (estado de la sincronización)
    F-->>Usuario: Muestra el resultado
```

---

## 7. Diagramas BPMN

Los procesos se representan con `flowchart` de Mermaid y **carriles (subgraph)** para
indicar qué actor realiza cada actividad.

### 7.1 Proceso: registro y actualización manual de productos

```mermaid
flowchart TD
    subgraph Usuario
        A([Inicio]) --> B[Llena el formulario]
        B --> C[Pulsa Guardar]
    end

    subgraph Frontend
        C --> D[Envía POST o PUT a /api]
        D --> E{¿Respuesta correcta?}
        E -->|Sí| F[Recarga la tabla]
        E -->|No| G[Muestra mensaje de error]
    end

    subgraph Backend
        D --> H[Valida los datos]
        H --> I[INSERT o UPDATE en products]
    end

    subgraph BaseDeDatos["Base de Datos"]
        I --> J[(Producto guardado)]
    end

    F --> K([Fin])
    G --> K
```

### 7.2 Proceso: sincronización periódica con la API externa

```mermaid
flowchart TD
    subgraph Backend
        A([Temporizador]) --> B[El worker consulta FakeStoreAPI]
        B --> C{¿Conexión exitosa?}
        C -->|No| D[Registra FAILED]
        C -->|Sí| E[Recorre los productos externos]
        E --> F{¿Existe external_id?}
        F -->|Sí| G[UPDATE del producto]
        F -->|No| H[INSERT del producto]
        G --> I[Registra SUCCESS]
        H --> I
    end

    subgraph BaseDeDatos["Base de Datos"]
        G --> J[(products)]
        H --> J
        D --> K[(sync_logs)]
        I --> K
    end
```

### 7.3 Proceso: consulta y eliminación de productos

```mermaid
flowchart TD
    subgraph Usuario
        A([Inicio]) --> B[Consulta la lista de productos]
        B --> C{¿Qué desea hacer?}
        C -->|Ver| D[Revisa la tabla]
        C -->|Eliminar| E[Pulsa Eliminar]
    end

    subgraph Frontend
        E --> F[Confirma la eliminación]
        F --> G[Envía DELETE /api/products/:id]
        G --> H{¿Respuesta correcta?}
        H -->|Sí| I[Recarga la tabla]
        H -->|No| J[Muestra mensaje de error]
    end

    subgraph Backend
        G --> K[Borra el producto]
    end

    subgraph BaseDeDatos["Base de Datos"]
        K --> L[(products)]
    end

    D --> M([Fin])
    I --> M
    J --> M
```

---

## 8. Guía de ejecución

### Requisitos

- Docker y Docker Compose instalados.
- Git.
- Puerto `8080` (frontend), `3000` (backend) y `5432` (base de datos) libres.

### Pasos

1. **Clonar el repositorio**

   ```bash
   git clone https://github.com/santiyn2/inventario-sincronizado.git
   cd inventario-sincronizado
   ```

2. **Crear el archivo de variables de entorno**

   ```bash
   # Linux / macOS
   cp .env.example .env

   # Windows
   copy .env.example .env
   ```

   Contenido de ejemplo:

   ```env
   DB_USER=admin
   DB_PASSWORD=secret
   DB_NAME=inventory_db
   DB_PORT=5432
   API_PORT=3000
   FRONTEND_PORT=8080
   ```

3. **Levantar los contenedores**

   ```bash
   docker compose up --build
   ```

   La primera vez, PostgreSQL ejecuta automáticamente el archivo
   `backend/migrations/001_init_schema.sql` y crea las tablas y las categorías
   iniciales.

4. **Abrir la aplicación**

   | Servicio | URL |
   | --- | --- |
   | Frontend | <http://localhost:8080> |
   | API interna | <http://localhost:3000/api/products> |
   | Health check | <http://localhost:3000/health> |

5. **Probar la sincronización**

   Pulsar el botón **"Sincronizar ahora"** en la interfaz, o ejecutar:

   ```bash
   curl -X POST http://localhost:3000/api/sync
   ```

6. **Detener los contenedores**

   ```bash
   docker compose down
   ```

   Si se necesita reiniciar la base de datos desde cero (borra los datos):

   ```bash
   docker compose down -v
   ```

---

## 9. Estructura del repositorio

```
inventario-sincronizado/
├── docker-compose.yml
├── .env.example
├── backend/
│   ├── Dockerfile
│   ├── index.js                 # API REST (CRUD + /api/sync)
│   ├── migrations/
│   │   └── 001_init_schema.sql  # Tablas y categorías iniciales
│   └── src/sync/worker.js       # Sincronización con FakeStoreAPI
├── frontend/
│   ├── Dockerfile               # nginx:alpine
│   ├── nginx.conf               # Proxy /api/ → backend:3000
│   ├── index.html
│   ├── styles.css
│   └── app.js                   # fetch al API interna
└── docs/
    ├── arquitectura.md
    ├── bitacora_ia.md
    └── ...
```

---

## 10. Decisiones, limitaciones y trabajo futuro

### Decisiones tomadas

- **Frontend estático con Nginx** en lugar de un framework: menos dependencias y más
  fácil de explicar.
- **Proxy de Nginx** (`/api/` → `backend:3000`) para evitar CORS y exponer un solo
  puerto al usuario.
- **Variable en `proxy_pass` + `resolver 127.0.0.11`** para que Nginx arranque aunque
  el backend todavía no esté disponible.
- **Tres contenedores separados** para aislar responsabilidades y fallos.
- **Variables de entorno** para credenciales y puertos, sin datos sensibles en el
  código ni en el repositorio.
- **Sincronización automática con `setInterval`** cada 60 minutos (configurable con
  `SYNC_INTERVAL_MS`) y una bandera `sincronizando` para evitar ejecuciones
  simultáneas.
- **Estadísticas reales en `/api/sync`**: el endpoint espera al worker y devuelve los
  conteos reales (los mismos que se registran en `sync_logs`); si el worker falla,
  responde `500`.

### Limitaciones conocidas

- El worker inserta los productos nuevos con `category_id = 1` (categoría fija).
- El estado `OUT_OF_SYNC` está definido en el modelo, pero aún no se utiliza.
- `sync_logs` no tiene relación directa con `products`; es un historial general.
- El frontend muestra las imágenes usando la URL externa que entrega FakeStoreAPI.

### Trabajo futuro

- Resolver la categoría del producto externo con `categories.external_name`.
- Agregar pruebas automatizadas de los endpoints.
- Proxyficar las imágenes si se exige que el navegador no consulte ningún dominio
  externo.
