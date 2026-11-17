# 📐 Diagramas UML del Sistema

## 1. Diagrama de Clases (Modelo de Datos)

```mermaid
classDiagram
    class Categories {
        +Int id
        +String name
        +String external_name
        +List~Products~ products
    }
    
    class Products {
        +Int id
        +Int? external_id
        +String title
        +String? description
        +Decimal price
        +Int stock
        +String? image_url
        +Int? category_id
        +String sync_status
        +DateTime created_at
        +DateTime updated_at
        +Categories category
    }
    
    class SyncLogs {
        +Int id
        +DateTime executed_at
        +String status
        +Int records_processed
        +Int records_updated
        +String? error_message
    }
    
    Categories "1" -- "*" Products : has
    Products "1" -- "1" Categories : belongs_to
    SyncLogs "1" -- "*" Products : syncs
```

## 2. Diagrama de Secuencia (Flujo de Sincronización)

```mermaid
sequenceDiagram
    participant U as Usuario
    participant F as Frontend
    participant B as Backend API
    participant W as Worker Sync
    participant DB as PostgreSQL
    participant FS as FakeStoreAPI
    
    U->>F: Click "Sincronizar ahora"
    F->>B: POST /api/sync
    B->>W: Ejecutar worker.js
    W->>FS: GET /products
    FS-->>W: JSON array [20 products]
    
    loop Por cada producto externo
        W->>DB: SELECT WHERE external_id = ?
        DB-->>W: Existe / No existe
        
        alt Existe
            W->>DB: UPDATE products SET ...
            DB-->>W: OK
        else No existe
            W->>DB: INSERT INTO products ...
            DB-->>W: OK
        end
    end
    
    W->>DB: INSERT INTO sync_logs con los conteos reales
    DB-->>W: OK
    W-->>B: Sync completado
    B-->>F: 200 OK {status: SUCCESS}
    F-->>U: Mostrar mensaje éxito
```

## 3. Diagrama de Componentes (Contenedores y APIs)

```mermaid
graph TB
    subgraph "Frontend Container"
        A[HTML/CSS/JS + Nginx<br/>Port 8080]
    end
    
    subgraph "Backend Container"
        B[Express API<br/>Port 3000]
        C[Worker Sync<br/>setInterval 60 min]
    end
    
    subgraph "Database Container"
        D[(PostgreSQL<br/>Port 5432)]
    end
    
    subgraph "External API"
        E[FakeStoreAPI<br/>https://fakestoreapi.com]
    end
    
    A -->|HTTP REST| B
    B -->|SQL Queries| D
    C -->|SQL Queries| D
    C -->|HTTPS GET| E
    B -->|invoca función| C
    
    style A fill:#e1f5fe
    style B fill:#fff3e0
    style C fill:#fff3e0
    style D fill:#e8f5e9
    style E fill:#fce4ec
```

---

## 📋 Descripción de los Diagramas

### Diagrama de Clases
Modela la estructura estática del sistema mostrando:
- **Categories**: Almacena categorías de productos
- **Products**: Entidad principal con datos del inventario
- **SyncLogs**: Historial de ejecuciones de sincronización
- Relaciones: 1-N entre Categories y Products, 1-N entre SyncLogs y Products

### Diagrama de Secuencia
Representa el flujo dinámico cuando un usuario solicita sincronizar:
1. Usuario hace click en el botón
2. Frontend envía POST /api/sync
3. Backend ejecuta worker
4. Worker consulta FakeStoreAPI
5. Se procesan todos los productos (actualizar o insertar)
6. Se registra log en sync_logs
7. Se responde al usuario

### Diagrama de Componentes
Muestra la arquitectura de contenedores Docker:
- Frontend HTML/CSS/JS + Nginx (puerto 8080)
- Backend Express + Worker de sincronización (puerto 3000)
- PostgreSQL (puerto 5432)
- FakeStoreAPI externa
- Flechas indican comunicación entre componentes
