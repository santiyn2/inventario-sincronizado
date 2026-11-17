# 📘 Especificación de API Interna

## Base URL
```
http://localhost:3000
```

## Autenticación
No requiere autenticación (API interna).

## Códigos de Estado
| Código | Significado |
|--------|-------------|
| 200 | OK - Operación exitosa |
| 201 | Created - Recurso creado |
| 400 | Bad Request - Datos inválidos |
| 404 | Not Found - Recurso no encontrado |
| 409 | Conflict - Ya hay una sincronización en curso |
| 500 | Internal Server Error - Error del servidor |

---

## 📦 Productos

### Listar todos los productos
```
GET /api/products
```

**Respuesta 200 OK:**
```json
[
  {
    "id": 1,
    "external_id": 3,
    "title": "Mens Casual Slim Fit",
    "description": "Great outerwear jackets...",
    "price": "55.99",
    "stock": 15,
    "image_url": "https://fakestoreapi.com/img/71z3kpMAYsL._AC_UY879_.jpg",
    "category_id": 2,
    "category_name": "Ropa",
    "sync_status": "SYNCHRONIZED",
    "created_at": "2026-10-31T00:00:00Z",
    "updated_at": "2026-10-31T00:00:00Z"
  }
]
```

### Obtener producto por ID
```
GET /api/products/:id
```

**Parámetros:**
- `id` (path): ID del producto

**Respuesta 200 OK:**
```json
{
  "id": 1,
  "external_id": 3,
  "title": "Mens Casual Slim Fit",
  "description": "Great outerwear jackets...",
  "price": "55.99",
  "stock": 15,
  "image_url": "https://fakestoreapi.com/img/71z3kpMAYsL._AC_UY879_.jpg",
  "category_id": 2,
  "category_name": "Ropa",
  "sync_status": "SYNCHRONIZED",
  "created_at": "2026-10-31T00:00:00Z",
  "updated_at": "2026-10-31T00:00:00Z"
}
```

**Respuesta 404 Not Found:**
```json
{
  "error": "Producto no encontrado"
}
```

### Crear producto
```
POST /api/products
```

**Body (JSON):**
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

**Respuesta 201 Created:**
```json
{
  "id": 6,
  "external_id": null,
  "title": "Nuevo Producto Local",
  "description": "Descripción del producto",
  "price": "25.50",
  "stock": 10,
  "image_url": "https://via.placeholder.com/150",
  "category_id": 1,
  "sync_status": "LOCAL_ONLY",
  "created_at": "2026-10-31T00:00:00Z",
  "updated_at": "2026-10-31T00:00:00Z"
}
```

### Actualizar producto
```
PUT /api/products/:id
```

**Parámetros:**
- `id` (path): ID del producto

**Body (JSON):** (campos a actualizar)
```json
{
  "title": "Título actualizado",
  "price": 30.00,
  "stock": 5
}
```

**Respuesta 200 OK:**
```json
{
  "id": 1,
  "external_id": 3,
  "title": "Título actualizado",
  "description": "Great outerwear jackets...",
  "price": "30.00",
  "stock": 5,
  "image_url": "https://fakestoreapi.com/img/71z3kpMAYsL._AC_UY879_.jpg",
  "category_id": 2,
  "sync_status": "SYNCHRONIZED",
  "created_at": "2026-10-31T00:00:00Z",
  "updated_at": "2026-10-31T00:00:00Z"
}
```

### Eliminar producto
```
DELETE /api/products/:id
```

**Parámetros:**
- `id` (path): ID del producto

**Respuesta 200 OK:**
```json
{
  "message": "Producto eliminado correctamente"
}
```

---

## 🔄 Sincronización

### Forzar sincronización con FakeStoreAPI
```
POST /api/sync
```

**Descripción:** Ejecuta el proceso de sincronización que consulta `https://fakestoreapi.com/products`, actualiza precios/descripciones/imágenes de productos vinculados por `external_id`, e inserta productos nuevos. La sincronización también se ejecuta automáticamente cada 60 minutos.

**Respuesta 200 OK:** los conteos son los valores reales de la ejecución.
```json
{
  "status": "SUCCESS",
  "records_processed": 20,
  "records_updated": 20,
  "executed_at": "2026-10-31T00:00:00Z"
}
```

**Respuesta 409 Conflict:** si ya hay una sincronización en curso.
```json
{
  "error": "Ya hay una sincronización en curso"
}
```

**Respuesta 500 Internal Server Error:** si el worker falla, se devuelve el mensaje real del error.
```json
{
  "error": "FakeStoreAPI respondió con HTTP 503"
}
```

---

## 🏥 Health Check

### Verificar estado del servidor
```
GET /health
```

**Respuesta 200 OK:**
```json
{
  "status": "ok"
}
```

**Respuesta 503 Service Unavailable (si no hay BD):**
```json
{
  "status": "db_error",
  "error": "Connection refused"
}
```
