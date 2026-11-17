const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST || 'db',
  port: process.env.DB_PORT || 5432,
  user: process.env.DB_USER || 'inventory_user',
  password: process.env.DB_PASSWORD || 'inventory_pass',
  database: process.env.DB_NAME || 'inventory_db',
  max: 10,
});

const API_URL = process.env.FAKESTORE_API_URL || 'https://fakestoreapi.com/products';

/**
 * Consulta la API externa (FakeStoreAPI) y sincroniza los datos con la BD local.
 * Registra el resultado en sync_logs y devuelve los conteos reales.
 * Si algo falla, registra FAILED y lanza el error para que el endpoint responda 500.
 */
async function syncWithExternalAPI() {
  let recordsProcessed = 0;
  let recordsUpdated = 0;

  try {
    // Consultar API externa
    const response = await fetch(API_URL);
    if (!response.ok) {
      throw new Error(`FakeStoreAPI respondió con HTTP ${response.status}`);
    }
    const externalProducts = await response.json();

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

    return {
      status: 'SUCCESS',
      records_processed: recordsProcessed,
      records_updated: recordsUpdated,
    };
  } catch (err) {
    // Registrar error en sync_logs sin ocultar el error original
    try {
      await pool.query(
        `INSERT INTO sync_logs (status, records_processed, records_updated, error_message)
         VALUES ('FAILED', $1, $2, $3)`,
        [recordsProcessed, recordsUpdated, err.message]
      );
    } catch (logErr) {
      console.error(`[${new Date().toISOString()}] No se pudo registrar el error en sync_logs:`, logErr.message);
    }

    console.error(`[${new Date().toISOString()}] Error en sincronización:`, err.message);
    throw err;
  }
}

// Permite ejecutar el worker solo desde la terminal: node src/sync/worker.js
if (require.main === module) {
  syncWithExternalAPI()
    .then(() => pool.end())
    .catch(async () => {
      await pool.end();
      process.exitCode = 1;
    });
}

module.exports = { syncWithExternalAPI };
