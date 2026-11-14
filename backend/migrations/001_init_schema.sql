-- Esquema de base de datos para inventario-sincronizado
-- Crear las tablas principales según la especificación técnica

-- Tabla de categorías
CREATE TABLE IF NOT EXISTS categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    external_name VARCHAR(100)
);

-- Tabla de productos
CREATE TABLE IF NOT EXISTS products (
    id SERIAL PRIMARY KEY,
    external_id INTEGER UNIQUE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    price DECIMAL(10, 2) NOT NULL,
    stock INTEGER NOT NULL DEFAULT 0,
    image_url VARCHAR(500),
    category_id INTEGER REFERENCES categories(id),
    sync_status VARCHAR(20) DEFAULT 'LOCAL_ONLY',
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Tabla de registro de sincronizaciones
CREATE TABLE IF NOT EXISTS sync_logs (
    id SERIAL PRIMARY KEY,
    executed_at TIMESTAMP DEFAULT NOW(),
    status VARCHAR(20) NOT NULL,
    records_processed INTEGER,
    records_updated INTEGER,
    error_message TEXT
);

-- Insertar categorías de ejemplo
INSERT INTO categories (name, external_name) VALUES
    ('Electrónica', 'electronics'),
    ('Ropa', 'men''s clothing'),
    ('Accesorios', 'women''s clothing'),
    ('Joyería', 'jewelery'),
    ('Hogar', 'home')
ON CONFLICT DO NOTHING;

-- Índices para optimizar consultas
CREATE INDEX IF NOT EXISTS idx_products_category_id ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_sync_status ON products(sync_status);
CREATE INDEX IF NOT EXISTS idx_sync_logs_executed_at ON sync_logs(executed_at);