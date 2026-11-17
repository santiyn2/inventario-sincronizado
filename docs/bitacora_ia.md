# Bitácora de Consultas a la IA

> Registro cronológico de las consultas realizadas a la IA durante el desarrollo
> del proyecto **Aplicación de Gestión de Inventarios con Sincronización a una API
> Externa**. Conforme a la normativa de evaluación, la IA se utilizó únicamente
> como **asesor conceptual y depurador de errores**: cada consulta es una pregunta
> de arquitectura, sintaxis o depuración puntual, y la solución fue construida y
> aplicada en el código por el integrante responsable de cada módulo. La IA no
> generó código fuente de la aplicación.

> **Roles oficiales del equipo:**
>
> * **Santiago Escalante Meriño** — DevOps, Arquitectura y Documentación
>   (`docker-compose.yml`, `Dockerfile`, `nginx.conf`, `docs/`, `README.md`)
> * **Juan Sebastián Laborde Escorcia** — Backend - API Interna (CRUD) y Base de Datos
>   (`backend/index.js`, `backend/migrations/001_init_schema.sql`)
> * **Luis Eduardo Arrieta Caballero** — Backend - Sincronización Externa
>   (`backend/src/sync/worker.js`)
> * **Andrés Felipe Castro** — Frontend y UI
>   (`frontend/index.html`, `frontend/styles.css`, `frontend/app.js`)

---

### Consulta #1 - 2026-11-14
* **Autor / Responsable:** Santiago Escalante Meriño — DevOps, Arquitectura y Documentación
* **Módulo / Archivo:** `docker-compose.yml`, `.env.example`
* **Prompt / Consulta realizada:** > "¿Cómo debo estructurar el archivo `docker-compose.yml` para dividir el sistema en 3 contenedores separados (`db`, `backend`, `frontend`), considerando que parte del equipo trabaja en Linux y otro integrante en un entorno distinto, y cómo hago que el backend espere a que PostgreSQL esté realmente listo usando `healthcheck` con `pg_isready` y `depends_on: condition: service_healthy`?"
* **Orientación / Implementación aplicada por el estudiante:** Se explicó que Docker Compose abstrae la diferencia de sistemas operativos del equipo porque el entorno se construye desde las imágenes (`postgres:15-alpine`, `node:18-alpine`, `nginx:alpine`), que la red interna resuelve el nombre del servicio `db` como host, y que el volumen nombrado `db_data` conserva los datos entre reinicios. Con esa guía, Santiago escribió `docker-compose.yml` con los tres servicios (`db`, `backend`, `frontend`), el `healthcheck` de `pg_isready -U ${DB_USER} -d ${DB_NAME}` (5 s de intervalo y 5 reintentos), `depends_on: db: condition: service_healthy`, el volumen `db_data:/var/lib/postgresql/data`, el montaje de `./backend/migrations:/docker-entrypoint-initdb.d:ro` y las variables en `.env.example` (`DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_PORT`, `API_PORT`, `FRONTEND_PORT`, `SYNC_INTERVAL_MS`).

### Consulta #2 - 2026-11-14
* **Autor / Responsable:** Juan Sebastián Laborde Escorcia — Backend - API Interna (CRUD) y Base de Datos
* **Módulo / Archivo:** `backend/migrations/001_init_schema.sql`, montaje en `docker-compose.yml`
* **Prompt / Consulta realizada:** > "¿Qué esquema relacional me recomiendas en PostgreSQL para separar categorías, productos locales y productos traídos de una API externa sin duplicarlos, qué restricciones conviene aplicar (`external_id UNIQUE`, `sync_status`) y cómo aprovecho el montaje en `/docker-entrypoint-initdb.d` para que las tablas se creen automáticamente?"
* **Orientación / Implementación aplicada por el estudiante:** Se recomendaron tres tablas: `categories`, `products` (con `external_id INTEGER UNIQUE`, `sync_status` por defecto `'LOCAL_ONLY'`, `price DECIMAL(10,2)`, `stock` con valor por defecto `0` y `category_id` como llave foránea) y `sync_logs` (`status`, `records_processed`, `records_updated`, `error_message`, `executed_at`). Juan Sebastián escribió `backend/migrations/001_init_schema.sql`, sembró las cinco categorías iniciales (Electrónica, Ropa, Accesorios, Joyería, Hogar) con `ON CONFLICT DO NOTHING` y creó los índices `idx_products_category_id`, `idx_products_sync_status` e `idx_sync_logs_executed_at`. Verificó que PostgreSQL ejecuta el script solo la primera vez que se crea el volumen `db_data`.

### Consulta #3 - 2026-11-14
* **Autor / Responsable:** Juan Sebastián Laborde Escorcia — Backend - API Interna (CRUD) y Base de Datos
* **Módulo / Archivo:** `backend/index.js`
* **Prompt / Consulta realizada:** > "¿Cómo estructuro los endpoints REST en Express (`GET`, `POST`, `PUT` y `DELETE /api/products`, más `/health`) usando consultas parametrizadas (`$1, $2...`) con la librería `pg` para evitar inyección SQL, y qué códigos de respuesta conviene devolver cuando faltan datos o el producto no existe?"
* **Orientación / Implementación aplicada por el estudiante:** Se explicó el patrón de un `Pool` de `pg` leyendo las variables de entorno, el uso de `express.json()`, las consultas parametrizadas para no concatenar valores en el SQL, y la semántica de `400` (datos obligatorios faltantes) frente a `404` (recurso inexistente). Juan Sebastián implementó `GET /api/products` con `LEFT JOIN categories` para devolver `category_name` y orden descendente por `id`; `GET /api/products/:id` con `404`; `POST` con validación de `title`, `price`, `stock` y `category_id` (`400`) e inserción con `sync_status = 'LOCAL_ONLY'` y `201`; `PUT` con `COALESCE` sobre los campos enviados, `updated_at = NOW()` y `404` cuando no hay filas; `DELETE` con `rowCount` para detectar el `404`; y `/health` que ejecuta `SELECT 1` y responde `503` con `status: 'db_error'` si la base falla.

### Consulta #4 - 2026-11-14
* **Autor / Responsable:** Luis Eduardo Arrieta Caballero — Backend - Sincronización Externa
* **Módulo / Archivo:** `backend/src/sync/worker.js`
* **Prompt / Consulta realizada:** > "¿Cuál es la forma más limpia en Node.js de consultar `https://fakestoreapi.com/products`, verificar con `external_id` si cada producto ya existe para actualizarlo o insertarlo, y dejar el historial de cada ejecución en la tabla `sync_logs`?"
* **Orientación / Implementación aplicada por el estudiante:** Se explicó el *upsert* manual (buscar por `external_id`, `UPDATE` si existe / `INSERT` si es nuevo) y la conveniencia de registrar el resultado dentro de `try/catch` para no perder la trazabilidad. Luis Eduardo implementó `syncWithExternalAPI()` usando `fetch(API_URL)` (con `FAKESTORE_API_URL` como variable de entorno), validación de `response.ok`, actualización de `title`, `description`, `price` e `image_url` con `updated_at = NOW()` y `sync_status = 'SYNCHRONIZED'`, inserción de los nuevos con `stock = 0`, y escritura en `sync_logs` con estado `'SUCCESS'` o `'FAILED'`, conteos reales y `error_message`. El error se vuelve a lanzar (`throw`) para que el endpoint pueda responder `500`, y el worker puede ejecutarse solo con `node src/sync/worker.js`.

### Consulta #5 - 2026-11-14
* **Autor / Responsable:** Santiago Escalante Meriño — DevOps, Arquitectura y Documentación (Nginx)
* **Módulo / Archivo:** `frontend/nginx.conf`, `frontend/Dockerfile`, `frontend/` (estructura)
* **Prompt / Consulta realizada:** > "Al levantar el contenedor de Nginx me aparece `host not found in upstream backend` si el backend todavía está apagado. ¿Cómo depuro ese error para que Nginx arranque de todas formas y redirija `/api/` a `http://backend:3000` sin problemas de CORS, usando `resolver 127.0.0.11 valid=30s;` y una variable en `proxy_pass`? ¿Conviene además abandonar el scaffold de React/Vite y servir archivos estáticos?"
* **Orientación / Implementación aplicada por el estudiante:** Se explicó que Nginx resuelve los `upstream` al arrancar, y que al usar el DNS interno de Docker con una variable (`set $backend_upstream http://backend:3000; proxy_pass $backend_upstream;`) la resolución ocurre en tiempo de petición, por lo que el contenedor arranca aunque `backend` esté detenido. Santiago aplicó ese patrón en `frontend/nginx.conf` con `try_files $uri $uri/ /index.html` y `proxy_set_header Host`/`X-Real-IP`, dejó el `Dockerfile` copiando `nginx.conf` a `/etc/nginx/conf.d/default.conf` y solo `index.html`, `styles.css` y `app.js` al docroot, y reemplazó el scaffold React+Vite por esos tres archivos estáticos. Así el proxy inverso evita CORS porque el navegador solo habla con el mismo origen.

### Consulta #6 - 2026-11-14
* **Autor / Responsable:** Andrés Felipe Castro — Frontend y UI
* **Módulo / Archivo:** `frontend/app.js`, `frontend/index.html`
* **Prompt / Consulta realizada:** > "¿Me explicas con un ejemplo corto de nivel estudiantil cómo consumir `GET /api/products` con `fetch` y `async/await`, pintar dinámicamente las filas dentro de `#cuerpo-tabla` y manejar los clics de Editar y Eliminar de cada fila usando delegación de eventos y `data-id`, sin librerías externas?"
* **Orientación / Implementación aplicada por el estudiante:** Se explicó el ciclo de `fetch` (validar `respuesta.ok`, convertir con `.json()`), la creación de filas con `document.createElement` e `innerHTML`, y por qué conviene un solo listener en el `tbody` en lugar de uno por botón. Andrés escribió `cargarProductos()` con la constante `API = '/api'` (aprovechando el proxy de Nginx), el mensaje de tabla vacía con `colspan="8"`, y en `DOMContentLoaded` registró el listener de clic sobre `cuerpoTabla` que lee `evento.target.dataset.id` y distingue `btn-editar`/`btn-eliminar` con `classList.contains`. También creó el helper `mostrarMensaje(texto, tipo)` sobre el párrafo `#mensaje`.

### Consulta #7 - 2026-11-14
* **Autor / Responsable:** Andrés Felipe Castro — Frontend y UI
* **Módulo / Archivo:** `frontend/index.html`, `frontend/app.js`
* **Prompt / Consulta realizada:** > "¿Cómo puedo reutilizar un mismo formulario HTML para crear con `POST` y editar con `PUT` usando un campo oculto `#producto-id`, qué validaciones básicas conviene hacer antes de enviar y cómo disparo `POST /api/sync` desde el botón de sincronización mostrando el resultado?"
* **Orientación / Implementación aplicada por el estudiante:** Se orientó el uso del campo oculto `#producto-id` como discriminador (vacío = crear, con valor = editar) y la recarga de datos del producto antes de editar. Andrés implementó `obtenerDatosFormulario()`, `limpiarFormulario()`, `crearProducto()` (que delega en `actualizarProducto(id)` si hay id), la validación de título, precio, stock y categoría con mensaje de error, y `prepararEdicion(id)` que consulta `GET /api/products/:id`, llena los campos y cambia el título del formulario a "Editar producto". `sincronizar()` hace `POST /api/sync` y muestra `status`, `records_updated` y `records_processed` antes de recargar la tabla.

### Consulta #8 - 2026-11-15
* **Autor / Responsable:** Andrés Felipe Castro — Frontend y UI (Estilos)
* **Módulo / Archivo:** `frontend/styles.css`
* **Prompt / Consulta realizada:** > "¿Cómo diseño un layout responsive de dos columnas en CSS puro (formulario a la izquierda y tabla a la derecha) con paleta de tema oscuro (`#121212` y `#1e1e24`), cómo diferencio los botones por jerarquía (esmeralda `#10b981`, azul `#3b82f6`, gris `#3f3f46`, rojo `#ef4444`), por qué la regla `.estado.LOCAL_ONLY` no se aplica y cómo separo los botones Editar y Eliminar con `margin-right: 8px`?"
* **Orientación / Implementación aplicada por el estudiante:** Se explicó el uso de `grid-template-columns: 320px 1fr` con una media query que colapsa a una columna, el contraste de botones sobre fondo oscuro y el error de sintaxis CSS. Andrés aplicó en `frontend/styles.css` el fondo `#121212`, paneles `#1e1e24`, bordes `#2e2e38` y texto `#f4f4f5`; los botones `.btn-sincronizar` (`#3b82f6`), `.btn-editar` (`#3f3f46`) y `.btn-eliminar` (`#ef4444`), con `border-radius: 6px`, `transition: background 0.2s` y `margin-right: 8px` en `.btn-editar`; y corrigió la regla `.estado.LOCAL_ONLY`, que tenía `color #f59e0b` sin dos puntos y por eso no se aplicaba (commits `1dee3e4` y `38a5b51`).

### Consulta #9 - 2026-11-15
* **Autor / Responsable:** Santiago Escalante Meriño — DevOps, Arquitectura y Documentación (Diagramas)
* **Módulo / Archivo:** `docs/arquitectura.md`, `docs/uml-diagrams.md`, `docs/bpmn-diagrams.md`
* **Prompt / Consulta realizada:** > "¿Cómo modelo en Mermaid los 3 diagramas UML del proyecto (Clases, Secuencia del CRUD y Secuencia de Sincronización) y los 3 diagramas BPMN con carriles dentro de la documentación, de forma que se entiendan a nivel académico y se mantengan separados por archivo?"
* **Orientación / Implementación aplicada por el estudiante:** Se explicaron los tipos de diagrama adecuados para cada caso: `classDiagram` para el modelo de datos, `sequenceDiagram` para los flujos CRUD y de sincronización, y `flowchart` con `subgraph` como carriles para los procesos BPMN (CRUD manual, sincronización automática y sincronización manual). Santiago redactó los 7 bloques de `docs/arquitectura.md` (1 de arquitectura, 3 UML y 3 BPMN) y luego los separó en `docs/uml-diagrams.md` (3 bloques) y `docs/bpmn-diagrams.md` (3 bloques), junto con la descripción textual de cada figura para la sustentación.

### Consulta #10 - 2026-11-16
* **Autor / Responsable:** Santiago Escalante Meriño — DevOps, Arquitectura y Documentación (Depuración de diagramas)
* **Módulo / Archivo:** `docs/bpmn-diagrams.md`, `docs/uml-diagrams.md`, `docs/arquitectura.md`
* **Prompt / Consulta realizada:** > "En GitHub me aparece `Parse error on line 2` al renderizar el diagrama BPMN #3 porque puse comillas dobles dentro de los corchetes (`A[Usuuario click "Sincronizar"]`). ¿Qué caracteres debo evitar en los nodos de Mermaid para que se dibujen bien en GitHub y cómo audito todos los bloques del repositorio?"
* **Orientación / Implementación aplicada por el estudiante:** Se explicó que las comillas dobles y los paréntesis sin escapar dentro de los nodos `[]` rompen el parser de Mermaid en GitHub. Santiago reemplazó el texto por `A[Usuario hace clic en Sincronizar]` (corrigiendo también el error tipográfico "Usuuario") y auditó los 13 bloques Mermaid del repositorio (7 en `docs/arquitectura.md`, 3 en `docs/uml-diagrams.md` y 3 en `docs/bpmn-diagrams.md`), confirmando en GitHub que todos renderizan sin errores (commit `0ece911`).

### Consulta #11 - 2026-11-16
* **Autor / Responsable:** Santiago Escalante Meriño — DevOps, Arquitectura y Documentación (Ramas y roles)
* **Módulo / Archivo:** `README.md`, `docs/arquitectura.md`, `docs/informe-tecnico.md`, `docs/bitacora_ia.md`
* **Prompt / Consulta realizada:** > "¿Cómo organizo el trabajo en Git para mantener la rama funcional `prototipo-uno` separada de `main` sin perder los commits ya subidos, y cómo corrijo la documentación (`README.md` y `docs/`) para que refleje exactamente a los 4 integrantes oficiales con sus roles reales, sin duplicar encargados?"
* **Orientación / Implementación aplicada por el estudiante:** Se explicó la diferencia entre trabajar sobre una rama de integración (`prototipo-uno`) y `main`, y por qué conviene evitarlo con `merge`/`rebase` prematuros cuando aún no hay entrega. Santiago organizó la rama `prototipo-uno`, reescribió las secciones del `README.md` con un responsable por módulo (Frontend y UI, Backend CRUD, Backend Sincronización, DevOps y Documentación) y alineó `docs/arquitectura.md` y `docs/informe-tecnico.md`, corrigiendo la duplicidad previa en la que el frontend aparecía asignado a dos personas (commit `112db1d`).

### Consulta #12 - 2026-11-17
* **Autor / Responsable:** Luis Eduardo Arrieta Caballero, Juan Sebastián Laborde Escorcia y Santiago Escalante Meriño — Backend y Arquitectura
* **Módulo / Archivo:** `backend/index.js`, `backend/src/sync/worker.js`, `docs/execution-guide.md`, `docs/api-specification.md`
* **Prompt / Consulta realizada:** > "Antes de la entrega necesitamos una revisión final de arquitectura: ¿cómo implementamos una sincronización periódica automática con `setInterval` nativo y una bandera de control (`sincronizando`) que evite solapamientos con el botón manual, cómo devolvemos los conteos reales desde `sync_logs` propagando errores HTTP `500`, cómo liberamos correctamente la conexión inicial del pool al comprobar la base con `SELECT 1`, y qué debemos revisar para que las guías describan solo los 3 contenedores reales?"
* **Orientación / Implementación aplicada por el estudiante:** Se explicó que `pool.query()` libera el cliente automáticamente (a diferencia de `pool.connect()`, que exige `release()`), y cómo coordinar `setInterval` con una bandera. El equipo aplicó en `backend/index.js` la constante `SYNC_INTERVAL_MS` (60 minutos por defecto), la función `ejecutarSincronizacion()` que devuelve `null` si ya hay una sincronización en curso, `iniciarSincronizacionAutomatica()` con `setInterval` que omite la ejecución si `sincronizando` está activo, y `POST /api/sync` respondiendo `409` si hay solapamiento, los conteos reales y `500` cuando falla la API externa. En `backend/src/sync/worker.js` se mantuvo el registro `FAILED` y el `throw` del error. `iniciarServidor()` comprueba la base con `SELECT 1` antes de `app.listen` y arranca el temporizador solo si la conexión funciona. Finalmente se alinearon `docs/execution-guide.md` y `docs/api-specification.md` con los 3 contenedores reales (`inventory_db`, `inventory_backend`, `inventory_frontend`) y el arranque automático de la migración (commit `940e2d6`).
