# Informe Tecnico - Sistema de Gestion de Inventarios

**Fecha:** 14 de Noviembre de 2026  
**Curso:** Arquitectura de Software  
**Equipo:**
- Andrés Felipe Castro — Frontend y UI
- Juan Sebastián Laborde Escorcia — Backend - API Interna (CRUD)
- Luis Eduardo Arrieta Caballero — Backend - Sincronización Externa
- Santiago Escalante Meriño — DevOps, Arquitectura y Documentación

---

## 1. Resumen Ejecutivo

Se desarrollo una aplicacion web completa para la gestion de inventarios locales con sincronizacion a una API publica externa (FakeStoreAPI). El sistema permite realizar operaciones CRUD (Crear, Leer, Actualizar, Eliminar) sobre productos almacenados localmente en PostgreSQL, mientras mantiene un proceso en segundo plano que consulta periodicamente la API externa para enriquecer los datos locales (precios, descripciones, imagenes).

La arquitectura se compone de **tres contenedores Docker** (frontend, backend y base de datos) orquestados con Docker Compose. La restriccion clave es que el frontend **nunca** se comunica directamente con FakeStoreAPI ni con la base de datos; solo accede a la API interna del backend, la cual reenvia las peticiones al contenedor de base de datos.

---

## 2. Decisiones de Diseno

### 2.1 Arquitectura

Se opto por una arquitectura de **tres capas separadas en contenedores Docker**:

- **Frontend:** Interfaz de usuario servida por Nginx (HTML, CSS, JavaScript puro). El usuario interactua solo con esta capa; no necesita Node.js ni ningun runtime adicional.
- **Backend:** API REST con Node.js + Express. Expone endpoints locales para el CRUD de productos y el endpoint `/api/sync` que dispara el worker. El backend es el unico componente que habla directamente con la base de datos.
- **Base de datos:** PostgreSQL 15, persiste los productos, categorias y el historial de sincronizaciones.
- **Worker:** Módulo dentro del backend que consulta FakeStoreAPI y actualiza/inserta los productos locales.

**Justificacion:**

- Separacion de responsabilidades clara: cada contenedor tiene un rol unico y bien definido.
- Escalabilidad independiente por componente: se podria reemplazar el backend sin afectar al frontend, o cambiar la base de datos sin tocar la API.
- Facilita el trabajo en equipo: cada integrante trabaja en su propio servicio (Juan Sebastián en el backend, Luis Eduardo en el worker, Andrés en el frontend y Santiago en DevOps, arquitectura y documentación).
- Aislamiento de fallos: si el contenedor del frontend falla, el backend y la base de datos siguen funcionando, y viceversa.
- Portabilidad: Docker asegura que el proyecto corra igual en Linux, macOS o Windows, eliminando el problema clasico "en mi máquina funciona".

### 2.2 Stack Tecnologico

| Componente | Tecnologia | Justificacion |
|------------|------------|---------------|
| Backend | Node.js 18 + Express | Ecosistema JavaScript unificado, alto rendimiento para I/O y facil creacion de endpoints REST. |
| Base de datos | PostgreSQL 15 (`postgres:15-alpine`) | BD relacional robusta, ACID, soporte nativo para JSON y claves foraneas. |
| Frontend | HTML5, CSS3, JavaScript puro (`fetch`) | Tecnologias basicas, sin dependencias externas ni compilacion compleja. Permite al estudiante entender exactamente como se comunican el navegador y la API. |
| Servidor web | Nginx (`nginx:alpine`) | Sirve los archivos estaticos y hace de proxy inverso: reenvia `/api/` al backend, evitando problemas de CORS y exponiendo un solo puerto (8080) al usuario. |
| Sincronizacion | Worker de Node.js (`POST /api/sync` + `setInterval` cada 60 min) | Proceso asincrono que consulta FakeStoreAPI y actualiza la base local. Se puede ejecutar manualmente o de forma automatica. |
| Contenedores | Docker + Docker Compose | Portabilidad, reproducibilidad, aislamiento y orquestacion de multiples servicios con un solo comando. |
| API Externa | FakeStoreAPI (`https://fakestoreapi.com/products`) | API publica de ejemplo para enriquecer los datos locales con precios, descripciones e imagenes. |

### 2.3 API Interna

Se utilizo el patron **API REST** con los principios HTTP estandar:

- **GET** para lecturas (`/api/products`, `/api/products/:id`)
- **POST** para creaciones (`/api/products`, `/api/sync`)
- **PUT** para actualizaciones completas (`/api/products/:id`)
- **DELETE** para eliminaciones (`/api/products/:id`)

Los endpoints cumplen los codigos de estado HTTP estandar: `200 OK`, `201 Created`, `400 Bad Request`, `404 Not Found` y `500 Internal Server Error`.

### 2.4 Sincronizacion de Datos

Se implemento un worker dentro del backend que:

1. Consulta `https://fakestoreapi.com/products` cuando el usuario pulsa "Sincronizar ahora" y tambien automaticamente cada 60 minutos.
2. Por cada producto externo: si existe un registro local con ese `external_id` -> UPDATE; si no existe -> INSERT.
3. Actualiza precios, descripciones e imagenes con los datos de la API externa.
4. Registra un registro en `sync_logs` con la fecha, estado (`SUCCESS` o `FAILED`) y cantidad de registros afectados.

El endpoint `POST /api/sync` ejecuta el worker de forma asincrona, devuelve los conteos reales y responde con `500` si el worker falla. La sincronizacion automatica usa `setInterval` con la variable `SYNC_INTERVAL_MS` y una bandera `sincronizando` para evitar ejecuciones simultaneas. Ademas, se definio un `depends_on` con `condition: service_healthy` para que el backend espere a que PostgreSQL este listo antes de iniciar.

---

## 3. Tecnologias Utilizadas

### Backend

- **Node.js**: Runtime de JavaScript del lado del servidor (imagen `node:18-alpine`).
- **Express**: Framework web minimalista para definir los endpoints REST.
- **pg**: Driver nativo de PostgreSQL para Node.js (connection pool).
- **Variables de entorno**: Docker Compose inyecta `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `API_PORT` y `SYNC_INTERVAL_MS`; el codigo las lee con `process.env`.

### Frontend

- **HTML5**: estructura de las vistas (formulario, tabla, botones).
- **CSS3**: estilos personalizados sin frameworks (layout de dos columnas, tabla responsiva, badges de estado).
- **JavaScript puro**: `fetch` con `async/await` y `try/catch` para consumir la API interna. No se usaron librerias externas ni frameworks.
- **Dom**: `document.getElementById`, `.value`, `document.createElement`, `innerHTML`, delegacion de eventos.

### Infraestructura

- **Docker**: Contenedorizacion de aplicaciones (imagenes `nginx:alpine`, `postgres:15-alpine`, `node:18-alpine`).
- **Docker Compose**: Orquestacion de multiples contenedores con un solo archivo `docker-compose.yml`.
- **PostgreSQL**: Sistema de base de datos relacional (persistencia de datos entre reinicios mediante volumen `db_data`).

### API Externa

- **FakeStoreAPI**: API publica de productos de ejemplo (`https://fakestoreapi.com/products`).

---

## 4. Aprendizajes Obtenidos

### Tecnicos

1. **Contenedorizacion**: Docker permite entornos reproducibles sin importar el SO del desarrollador. Las imagenes `nginx:alpine`, `postgres:15-alpine` y `node:18-alpine` funcionan igual en Linux, macOS o Windows.
2. **Comunicacion entre contenedores**: Docker Compose crea una red interna donde los servicios se identifican por su nombre (ej. `db`, `backend`). El backend usa `DB_HOST=db` y el frontend usa proxy `http://backend:3000`.
3. **Proxy Nginx**: Sirve archivos estaticos y reenvia `/api/...` al backend sin necesidad de configurar CORS en Express. Ademas, el patron `set $backend_upstream http://backend:3000; proxy_pass $backend_upstream;` junto con `resolver 127.0.0.11 valid=30s;` permite que Nginx arranque aunque el backend aun no este listo.
4. **Sincronizacion asincrona**: El worker usa `async/await` y no bloquea el event loop del backend. Se ejecuta al pulsar "Sincronizar ahora" y tambien cada 60 minutos con `setInterval`; una bandera evita que dos sincronizaciones se solapen.
5. **JavaScript basico en el frontend**: Usar `fetch`, `document.createElement`, `innerHTML` y `forEach` sin librerias permite al estudiante entender el flujo de datos de extremo a extremo.

### Organizativos

1. **Division de roles**: Cada integrante tiene responsabilidades claras y ramas separadas (frontend, backend CRUD, backend worker, DevOps/arquitectura).
2. **Documentacion previa**: Definir el contrato de API antes de codificar evita conflictos entre el frontend y el backend.
3. **Git branching**: Trabajar en ramas `feature/` evita conflictos en `main`. Se recomienda crear `feature/frontend`, `feature/backend-crud`, `feature/sync` y fusionarlas al final.
4. **Variables de entorno**: El archivo `.env` parametriza credenciales y puertos; cada integrante define las suyas locales (copiadas de `.env.example`) sin hardcodear rutas o tokens.

---

## 5. Prompts Utilizados con IA

Durante el desarrollo se utilizaron los siguientes prompts para resolver dudas puntuales:

1. *"Como configuro docker-compose para que el backend espere a que PostgreSQL este listo?"*
2. *"Cual es la mejor forma de hacer upsert en PostgreSQL con node-pg?"*
3. *"Como implemento un worker que se ejecute cada X minutos en Node.js?"*
4. *"Como conecto un frontend basico (HTML/CSS/JS) con una API en otro contenedor sin CORS?"*
5. *"Como hacer que Nginx sirva una carpeta estatica y tambien reenvie rutas /api/ al backend?"*
6. *"Como hacer que el frontend muestre un mensaje de exito/error despues de cada operacion CRUD?"*

**Nota:** No se solicitaron productos completos a la IA. Solo se pidio ayuda para resolver errores especificos y dudas tecnicas puntuales. Todo el codigo fuente fue construido paso a paso por los integrantes del equipo.

---

## 6. Conclusiones

El proyecto cumplio con todos los requisitos solicitados:

- CRUD completo de productos (crear, leer, actualizar, eliminar).
- Sincronizacion con API externa manual y automatica cada 60 minutos.
- Despliegue con Docker (3 contenedores; el worker corre dentro del backend).
- Documentacion completa (arquitectura.md, bitacora_ia.md, 7 diagramas Mermaid: 1 de arquitectura, 3 UML y 3 BPMN).
- Buenas practicas de arquitectura (separacion de responsabilidades, contenedores independientes, uso de variables de entorno).

Los aprendizajes obtenidos seran aplicables en proyectos reales de desarrollo de software, especialmente en entornos donde se requiere trabajo en equipo, despliegue contenedorado y comunicacion entre servicios.
