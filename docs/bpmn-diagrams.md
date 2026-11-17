# 📊 Diagramas BPMN del Sistema

## 1. Proceso CRUD Manual de Productos

```mermaid
flowchart TD
    A[Inicio: Usuario abre app] --> B{¿Qué acción?}
    B -->|Crear| C[Mostrar formulario]
    B -->|Leer| D[Listar productos]
    B -->|Actualizar| E[Seleccionar producto]
    B -->|Eliminar| F[Seleccionar producto]
    
    C --> G[Ingresar datos]
    G --> H[Validar campos]
    H -->|Válidos| I[Enviar POST /api/products]
    I --> J{¿Éxito?}
    J -->|Sí| K[Mostrar mensaje éxito]
    J -->|No| L[Mostrar error]
    
    D --> M[GET /api/products]
    M --> N[Renderizar tabla]
    
    E --> O[Mostrar formulario editable]
    O --> P[Modificar campos]
    P --> Q[Enviar PUT /api/products/:id]
    Q --> R{¿Éxito?}
    R -->|Sí| S[Actualizar tabla]
    R -->|No| T[Mostrar error]
    
    F --> U[Confirmar eliminación]
    U --> V[Enviar DELETE /api/products/:id]
    V --> W{¿Éxito?}
    W -->|Sí| X[Actualizar tabla]
    W -->|No| Y[Mostrar error]
    
    K --> Z[Fin]
    L --> Z
    N --> Z
    S --> Z
    T --> Z
    X --> Z
    Y --> Z
```

## 2. Proceso de Sincronización Automática (Worker)

```mermaid
flowchart TD
    A[Inicio: setInterval cada 60 min] --> B[Consultar FakeStoreAPI]
    B --> C{¿Conexión exitosa?}
    C -->|No| D[Registrar FAILED en sync_logs]
    D --> E[Fin con error]
    
    C -->|Sí| F[Recibir array de productos]
    F --> G{Por cada producto}
    G --> H[Verificar external_id en BD]
    H --> I{¿Existe?}
    I -->|Sí| J[Actualizar datos]
    I -->|No| K[Insertar nuevo producto]
    J --> L[Marcar como SYNCHRONIZED]
    K --> L
    L --> M{¿Más productos?}
    M -->|Sí| G
    M -->|No| N[Registrar SUCCESS en sync_logs]
    N --> O[Fin exitoso]
```

## 3. Proceso de Sincronización Manual (Botón del Usuario)

```mermaid
flowchart TD
    A[Usuuario click Sincronizar] --> B[Frontend: POST /api/sync]
    B --> C[Backend recibe petición]
    C --> D[Ejecutar worker.js]
    D --> E{Worker disponible?}
    E -->|No| F[Error: Worker no disponible]
    F --> G[Registrar FAILED]
    G --> H[Respuesta 500]
    
    E -->|Sí| I[Iniciar sincronización]
    I --> J[Consultar FakeStoreAPI]
    J --> K{¿Respuesta OK?}
    K -->|No| L[Registrar FAILED]
    L --> M[Respuesta 500]
    
    K -->|Sí| N[Procesar productos]
    N --> O[Actualizar/Insertar en BD]
    O --> P[Registrar SUCCESS]
    P --> Q[Respuesta 200 con stats]
    
    H --> R[Mostrar error al usuario]
    M --> R
    Q --> S[Mostrar éxito al usuario]
```

---

## 📋 Descripción de los Procesos BPMN

### 1. CRUD Manual
Proceso interactivo donde el usuario realiza operaciones sobre el inventario:
- **Crear**: Formulario → Validación → POST
- **Leer**: Listado automático GET
- **Actualizar**: Selección → Edición → PUT
- **Eliminar**: Confirmación → DELETE

### 2. Sincronización Automática
Proceso en segundo plano ejecutado por el worker:
- Se activa cada 60 minutos con `setInterval` (configurable con `SYNC_INTERVAL_MS`)
- Consulta API externa
- Compara con datos locales
- Actualiza o inserta según corresponda
- Registra resultado en sync_logs

### 3. Sincronización Manual
Proceso iniciado por el usuario desde la interfaz:
- Usuario presiona botón
- Frontend llama a API
- Backend ejecuta worker
- Se muestra resultado al usuario
- Se registra auditoría
