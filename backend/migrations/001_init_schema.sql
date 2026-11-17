-- Esquema de inventory_db. Idempotente: se puede ejecutar varias veces.

CREATE TABLE IF NOT EXISTS categories (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  external_name VARCHAR(100) NULL
);

CREATE TABLE IF NOT EXISTS products (
  id          SERIAL PRIMARY KEY,
  external_id INT NULL,
  title       VARCHAR(255) NOT NULL,
  description TEXT NULL,
  price       DECIMAL(10,2) NOT NULL,
  stock       INT NOT NULL DEFAULT 0,
  image_url   VARCHAR(500) NULL,
  category_id INT NULL REFERENCES categories(id),
  sync_status VARCHAR(20) NOT NULL DEFAULT 'LOCAL_ONLY'
              CHECK (sync_status IN ('LOCAL_ONLY', 'SYNCHRONIZED', 'OUT_OF_SYNC')),
  created_at  TIMESTAMP DEFAULT NOW(),
  updated_at  TIMESTAMP DEFAULT NOW()
);

-- Evita duplicados al sincronizar con FakeStoreAPI (varios NULL sí se permiten).
CREATE UNIQUE INDEX IF NOT EXISTS products_external_id_uniq
  ON products (external_id) WHERE external_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS sync_logs (
  id                SERIAL PRIMARY KEY,
  executed_at       TIMESTAMP DEFAULT NOW(),
  status            VARCHAR(20) CHECK (status IN ('SUCCESS', 'PARTIAL', 'FAILED')),
  records_processed INT,
  records_updated   INT,
  error_message     TEXT NULL
);

-- Categorías iniciales (las que usa FakeStoreAPI). Solo se insertan si la tabla está vacía.
INSERT INTO categories (name, external_name)
SELECT v.name, v.external_name
FROM (VALUES
  ('Ropa de hombre', 'men''s clothing'),
  ('Ropa de mujer',  'women''s clothing'),
  ('Joyería',        'jewelery'),
  ('Electrónica',    'electronics')
) AS v(name, external_name)
WHERE NOT EXISTS (SELECT 1 FROM categories);
