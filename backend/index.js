// Backend - API Interna de Inventarios
// Este archivo contiene el servidor Express con todos los endpoints CRUD
// y el endpoint de sincronización con FakeStoreAPI.

const express = require('express');
const { Pool } = require('pg');
const { syncWithExternalAPI } = require('./src/sync/worker');

const app = express();
app.use(express.json());

const pool = new Pool({
  host: process.env.DB_HOST || 'db',
  port: process.env.DB_PORT || 5432,
  user: process.env.DB_USER || 'inventory_user',
  password: process.env.DB_PASSWORD || 'inventory_pass',
  database: process.env.DB_NAME || 'inventory_db',
});

// Evita que la sincronización manual y la automática se ejecuten al mismo tiempo
let sincronizando = false;

// Cada cuánto corre la sincronización automática (por defecto, 60 minutos)
const SYNC_INTERVAL_MS = Number(process.env.SYNC_INTERVAL_MS) || 60 * 60 * 1000;

async function ejecutarSincronizacion() {
  if (sincronizando) {
    return null;
  }

  sincronizando = true;
  try {
    return await syncWithExternalAPI();
  } finally {
    sincronizando = false;
  }
}

/* ---------- HEALTH CHECK ---------- */
app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok' });
  } catch (err) {
    res.status(503).json({ status: 'db_error', error: err.message });
  }
});

/* ---------- PRODUCTS ENDPOINTS ---------- */
app.get('/api/products', async (req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT p.*, c.name AS category_name
      FROM products p
      LEFT JOIN categories c ON c.id = p.category_id
      ORDER BY p.id DESC
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/products/:id', async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT p.*, c.name AS category_name
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.id = $1`,
      [req.params.id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Producto no encontrado' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/products', async (req, res) => {
  try {
    const { title, description, price, stock, category_id, image_url } = req.body;
    if (!title || price == null || stock == null || !category_id) {
      return res.status(400).json({ error: 'Faltan campos obligatorios: title, price, stock, category_id' });
    }
    const { rows } = await pool.query(
      `INSERT INTO products (title, description, price, stock, category_id, image_url, sync_status)
       VALUES ($1, $2, $3, $4, $5, $6, 'LOCAL_ONLY')
       RETURNING *`,
      [title, description || null, price, stock, category_id, image_url || null]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/products/:id', async (req, res) => {
  try {
    const { title, description, price, stock, category_id, image_url } = req.body;
    const { rows } = await pool.query(
      `UPDATE products
       SET title = COALESCE($1, title),
           description = COALESCE($2, description),
           price = COALESCE($3, price),
           stock = COALESCE($4, stock),
           category_id = COALESCE($5, category_id),
           image_url = COALESCE($6, image_url),
           updated_at = NOW()
       WHERE id = $7
       RETURNING *`,
      [title, description, price, stock, category_id, image_url, req.params.id]
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Producto no encontrado' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/products/:id', async (req, res) => {
  try {
    const { rowCount } = await pool.query('DELETE FROM products WHERE id = $1', [req.params.id]);
    if (rowCount === 0) return res.status(404).json({ error: 'Producto no encontrado' });
    res.json({ message: 'Producto eliminado correctamente' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* ---------- SYNC ENDPOINT ---------- */
/**
 * Forzar sincronización con FakeStoreAPI
 * Ejecuta el worker de forma asíncrona y devuelve los conteos reales.
 * Si el worker falla, responde con 500 y el mensaje de error.
 */
app.post('/api/sync', async (_req, res) => {
  try {
    const resultado = await ejecutarSincronizacion();

    if (!resultado) {
      return res.status(409).json({ error: 'Ya hay una sincronización en curso' });
    }

    res.json({
      status: resultado.status,
      records_processed: resultado.records_processed,
      records_updated: resultado.records_updated,
      executed_at: new Date().toISOString(),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/* ---------- SERVER ---------- */
const PORT = process.env.API_PORT || 3000;

/**
 * Sincronización automática cada SYNC_INTERVAL_MS (60 minutos por defecto).
 * Usa setInterval nativo y la bandera "sincronizando" para evitar solapamientos.
 */
function iniciarSincronizacionAutomatica() {
  console.log(`Sincronización automática cada ${SYNC_INTERVAL_MS / 60000} minutos.`);

  setInterval(async () => {
    if (sincronizando) {
      console.log('Sincronización automática omitida: ya hay una en curso.');
      return;
    }

    try {
      console.log('Iniciando sincronización automática...');
      await ejecutarSincronizacion();
    } catch (err) {
      console.error('Error en la sincronización automática:', err.message);
    }
  }, SYNC_INTERVAL_MS);
}

async function iniciarServidor() {
  try {
    await pool.query('SELECT 1');

    app.listen(PORT, () => {
      console.log(`Backend escuchando en puerto ${PORT}`);
      iniciarSincronizacionAutomatica();
    });
  } catch (err) {
    console.error('No se pudo conectar a la base de datos:', err.message);
    process.exit(1);
  }
}

iniciarServidor();

module.exports = app;
