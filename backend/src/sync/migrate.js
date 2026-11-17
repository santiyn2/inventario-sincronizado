const fs = require('fs');
const path = require('path');
const pool = require('./db');

const MIGRATIONS_DIR = path.join(__dirname, '..', 'migraciones');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// En Docker la BD puede tardar unos segundos en aceptar conexiones.
async function waitForDb(retries = 15, delayMs = 2000) {
  for (let i = 1; i <= retries; i++) {
    try {
      await pool.query('SELECT 1');
      return;
    } catch (err) {
      console.log(`Esperando a la base de datos (${i}/${retries}): ${err.message}`);
      await sleep(delayMs);
    }
  }
  throw new Error('No se pudo conectar a la base de datos');
}

// Ejecuta en orden todos los .sql de /migraciones (son idempotentes).
async function migrate() {
  await waitForDb();
  const files = fs.readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql')).sort();
  for (const file of files) {
    await pool.query(fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8'));
    console.log(`Migración aplicada: ${file}`);
  }
}

module.exports = migrate;
