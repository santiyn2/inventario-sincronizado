const { Pool } = require('pg');
const http = require('https');

const pool = new Pool({
  host: process.env.DB_HOST || 'db',
  port: process.env.DB_PORT || 5432,
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'inventory_db',
  max: 10,
});

const API_URL = process.env.FAKESTORE_API_URL || 'https://fakestoreapi.com/products';

/**
 * Consulta la API externa (FakeStoreAPI) y sincroniza los datos con la BD local.
 * Registra el resultado en sync_logs.
 */
async function syncWithExternalAPI() {
  try {
    // Consultar API externa
    const response = await fetch(API_URL);
    const externalProducts = await response.json();

    let recordsProcessed = 0;
    let recordsUpdated = 0;

    for (const ep of externalProducts) {
      recordsProcessed++;
      const existing = await pool.query(
        `SELECT id, sync_status FROM products WHERE external_id = $1`,
        [ep.id]
      );

      if (existing.rows.length > 0) {
        // Actualizar datos del producto existente
        await pool.query(
          `UPDATE products SET title = $1, description = $2, price = $3,
             image_url = $4, updated_at = NOW(), sync_status = 'SYNCHRONIZED'
             WHERE id = $5`,
          [ep.title, ep.description, ep.price, ep.image, existing.rows[0].id]
        );
        recordsUpdated++;
      } else {
        // Insertar nuevo producto
        await pool.query(
          `INSERT INTO products (external_id, title, description, price,
             stock, image_url, sync_status, category_id)
             VALUES ($1, $2, $3, $4, 0, $5, 'SYNCHRONIZED', 1)`,
          [ep.id, ep.title, ep.description, ep.price, ep.image]
        );
      }
    }

    // Registrar en sync_logs
    await pool.query(
      `INSERT INTO sync_logs (status, records_processed, records_updated, error_message)
       VALUES ('SUCCESS', $1, $2, NULL)`,
      [recordsProcessed, recordsUpdated]
    );

    console.log(`[${new Date().toISOString()}] Sync completado: ${recordsProcessed} procesados, ${recordsUpdated} actualizados.`);
  } catch (err) {
    // Registrar error en sync_logs
    await pool.query(
      `INSERT INTO sync_logs (status, records_processed, records_updated, error_message)
       VALUES ('FAILED', 0, 0, $1)`,
      [err.message]
    );
    console.error(`[${new Date().toISOString()}] Error en sincronización:`, err.message);
  }
}

/**
 * Ejecuta el proceso de sincronización y cierra la conexión a la BD.
 */
(async () => {
  await syncWithExternalAPI();
  await pool.end();
})();