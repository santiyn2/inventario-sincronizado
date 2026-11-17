# Bitácora de Consultas a la IA

> Registro acumulativo de las consultas realizadas a la IA durante el desarrollo
> del proyecto. Conforme a la normativa de evaluación, la IA se utilizó únicamente
> como **asesor conceptual y depurador de errores**: en cada caso el integrante
> preguntó cómo hacer una parte del proyecto o cómo resolver un error puntual de
> arquitectura, sintaxis o configuración, y luego aplicó los cambios por su
> cuenta. La IA no generó código fuente de la aplicación.

> **Roles oficiales del equipo:**
>
> * **Santiago Escalante Meriño** — DevOps, Arquitectura y Documentación
> * **Juan Sebastián Laborde Escorcia** — Backend - API Interna (CRUD) y Base de Datos
> * **Luis Eduardo Arrieta Caballero** — Backend - Sincronización Externa (FakeStoreAPI)
> * **Andrés Felipe Castro** — Frontend y UI

---

### Consulta #1 - 2026-11-14
* **Autor / Responsable:** Santiago Escalante Meriño — DevOps, Arquitectura y Documentación
* **Módulo / Archivo:** `docker-compose.yml`, `.env.example`
* **Prompt / Consulta realizada:** > "¿Cómo debo estructurar el archivo `docker-compose.yml` para levantar en contenedores separados PostgreSQL 15, un backend en Node.js y un frontend estático, logrando que el backend espere a que la base de datos esté lista antes de arrancar y que los datos no se pierdan al apagar los contenedores?"
* **Orientación / Implementación aplicada por el estudiante:** Se explicó el uso de redes internas de Docker (usando el nombre del servicio `db` como host), volúmenes nombrados (`db_data`) para persistencia, y la combinación de `healthcheck` con `pg_isready` + `depends_on: condition: service_healthy`. Con esa guía, Santiago configuró `docker-compose.yml` y `.env.example`.

### Consulta #2 - 2026-11-14
* **Autor / Responsable:** Juan Sebastián Laborde Escorcia — Backend - API Interna (CRUD) y Base de Datos
* **Módulo / Archivo:** `backend/migrations/001_init_schema.sql`, `backend/index.js`
* **Prompt / Consulta realizada:** > "¿Qué estructura de tablas y restricciones SQL me recomiendas en PostgreSQL para manejar productos locales junto con productos traídos de una API externa sin duplicarlos, y cómo evito inyección SQL básica al programar los endpoints CRUD en Express con la librería `pg`?"
* **Orientación / Implementación aplicada por el estudiante:** Se recomendó separar `categories`, `products` (con `external_id UNIQUE` y `sync_status` en `LOCAL_ONLY` / `SYNCHRONIZED`) y `sync_logs`, además de usar consultas parametrizadas (`$1, $2...`) en Express. Juan Sebastián escribió `backend/migrations/001_init_schema.sql` y los endpoints `GET`, `POST`, `PUT` y `DELETE` en `backend/index.js`.

### Consulta #3 - 2026-11-14
* **Autor / Responsable:** Luis Eduardo Arrieta Caballero — Backend - Sincronización Externa (FakeStoreAPI)
* **Módulo / Archivo:** `backend/src/sync/worker.js`
* **Prompt / Consulta realizada:** > "¿Cuál es la lógica más limpia y sencilla en Node.js para consultar `https://fakestoreapi.com/products`, verificar si cada producto ya existe en mi tabla `products` por su `external_id` para actualizarlo o insertarlo, y dejar un registro de auditoría en `sync_logs`?"
* **Orientación / Implementación aplicada por el estudiante:** Se explicó el patrón *upsert* manual (consultar por `external_id`, ejecutar `UPDATE` si existe o `INSERT` si es nuevo) envolviendo el proceso en `try/catch` para registrar el resultado (`SUCCESS` o `FAILED`) en `sync_logs`. Luis Eduardo programó `backend/src/sync/worker.js`.

### Consulta #4 - 2026-11-14
* **Autor / Responsable:** Santiago Escalante Meriño — DevOps, Arquitectura y Documentación (Nginx)
* **Módulo / Archivo:** `frontend/nginx.conf`, `frontend/Dockerfile`
* **Prompt / Consulta realizada:** > "Al levantar el contenedor de Nginx me sale el error `host not found in upstream backend` cuando el contenedor del backend aún está apagado. ¿Cómo configuro `nginx.conf` para redirigir `/api/` hacia `http://backend:3000` sin errores de CORS y sin que Nginx se caiga si el backend tarda en iniciar?"
* **Orientación / Implementación aplicada por el estudiante:** Se explicó el uso del DNS interno de Docker (`resolver 127.0.0.11 valid=30s;`) combinado con una variable en `proxy_pass` (`set $backend_upstream http://backend:3000;`) para resolver el host en tiempo de petición y no en el arranque. Santiago aplicó este ajuste en `frontend/nginx.conf` y `frontend/Dockerfile`.

### Consulta #5 - 2026-11-14
* **Autor / Responsable:** Andrés Felipe Castro — Frontend y UI
* **Módulo / Archivo:** `frontend/index.html`, `frontend/app.js`
* **Prompt / Consulta realizada:** > "Explícame con un ejemplo corto en JavaScript puro cómo hacer una petición `GET /api/products` usando `fetch` con `async/await` y pintar las filas dinámicamente en una tabla HTML, y cómo manejar los clics de los botones Editar y Eliminar de cada fila sin librerías externas."
* **Orientación / Implementación aplicada por el estudiante:** Se explicó el ciclo de `fetch` (`respuesta.ok`, `.json()`), el uso de un campo oculto `#producto-id` para diferenciar entre `POST` (crear) y `PUT` (editar) en un mismo formulario, y la delegación de eventos en `#cuerpo-tabla` usando `data-id`. Andrés implementó `frontend/index.html` y `frontend/app.js`.

### Consulta #6 - 2026-11-15
* **Autor / Responsable:** Andrés Felipe Castro — Frontend y UI (Estilos)
* **Módulo / Archivo:** `frontend/styles.css`
* **Prompt / Consulta realizada:** > "¿Cómo puedo organizar un layout de dos columnas (formulario a la izquierda y tabla a la derecha) en CSS puro con paleta de tema oscuro (`#121212` y `#1e1e24`) y evitar que los botones Editar y Eliminar de la tabla queden pegados?"
* **Orientación / Implementación aplicada por el estudiante:** Se orientó sobre el uso de CSS Grid/Flexbox responsive, contraste de botones en tema oscuro y espaciado mediante `margin-right: 8px` en `.btn-editar`. Andrés aplicó los ajustes visuales en `frontend/styles.css`.

### Consulta #7 - 2026-11-16
* **Autor / Responsable:** Santiago Escalante Meriño — DevOps, Arquitectura y Documentación (Diagramas)
* **Módulo / Archivo:** `docs/bpmn-diagrams.md`, `docs/uml-diagrams.md`, `docs/arquitectura.md`
* **Prompt / Consulta realizada:** > "En GitHub me aparece un error de sintaxis (`Parse error on line 2`) al renderizar el diagrama BPMN #3 en Mermaid porque puse comillas dobles dentro de los corchetes `[]`. ¿Qué caracteres debo evitar en Mermaid para que los diagramas UML y BPMN se dibujen bien en GitHub?"
* **Orientación / Implementación aplicada por el estudiante:** Se explicó que las comillas dobles y paréntesis sin escapar dentro de nodos `[]` rompen el parser de Mermaid en GitHub. Santiago corrigió los textos en `docs/bpmn-diagrams.md` y validó los diagramas de `docs/uml-diagrams.md` y `docs/arquitectura.md`.

### Consulta #8 - 2026-11-17
* **Autor / Responsable:** Luis Eduardo Arrieta Caballero y Juan Sebastián Laborde Escorcia — Backend - Sincronización Externa y API Interna
* **Módulo / Archivo:** `backend/index.js`, `backend/src/sync/worker.js`
* **Prompt / Consulta realizada:** > "¿Cómo podemos programar en Node.js nativo (sin instalar librerías externas) que el proceso de sincronización con FakeStoreAPI se ejecute automáticamente cada cierto tiempo en segundo plano, evitando que se solapen dos ejecuciones si el usuario también presiona el botón manual?"
* **Orientación / Implementación aplicada por el estudiante:** Se explicó el uso de `setInterval` junto con una bandera booleana de control (`sincronizando`) y la captura de errores HTTP para devolver códigos `500` reales y conteos exactos desde `sync_logs`. Los integrantes del backend integraron esta mejora en `backend/index.js` y `backend/src/sync/worker.js`.
