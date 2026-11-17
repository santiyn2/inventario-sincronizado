const path = require('path');
require('dotenv').config();
require('dotenv').config({ path: path.join(__dirname, '..', '.env') }); // .env de la raíz del repo
const express = require('express');
const cors = require('cors');
const migrate = require('./src/migrate');
const productsRouter = require('./src/routes/products');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

const origin = process.env.CORS_ORIGIN;
app.use(cors(origin && origin !== '*' ? { origin: origin.split(',').map((o) => o.trim()) } : undefined));
app.use(express.json());

// Healthcheck de Docker
app.get('/health', (req, res) => res.status(200).json({ status: 'ok' }));

// CRUD de productos
app.use('/api/products', productsRouter);

// TODO (Sincronización externa): montar aquí POST /api/sync, p. ej.
//   app.use('/api/sync', require('./src/sync/...'));

// Rutas inexistentes -> 404
app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

// Manejo central de errores: JSON mal formado -> 400, cualquier otro -> 500
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'JSON inválido en el cuerpo de la petición' });
  }
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor' });
});

migrate()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`API de inventario escuchando en el puerto ${PORT}`);
      // TODO (Sincronización externa): iniciar aquí el proceso periódico de sincronización.
    });
  })
  .catch((err) => {
    console.error('No se pudo iniciar el servidor:', err.message);
    process.exit(1);
  });
