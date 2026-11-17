const path = require('path');
require('dotenv').config();
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') }); // .env de la raíz del repo
const { Pool, types } = require('pg');

// DECIMAL (NUMERIC, oid 1700) llega como string; el contrato de la API exige número.
types.setTypeParser(1700, (value) => parseFloat(value));

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 5432,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'inventory_db',
});

module.exports = pool;
