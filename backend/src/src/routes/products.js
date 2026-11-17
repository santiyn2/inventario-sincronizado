const express = require('express');
const pool = require('../db');

const router = express.Router();

const COLUMNS =
  'id, external_id, title, description, price, stock, image_url, category_id, sync_status, updated_at';

// Si un producto SYNCHRONIZED cambia alguno de estos campos localmente, pasa a OUT_OF_SYNC.
// El stock es dato solo local, por eso no desincroniza.
const SYNCED_FIELDS = ['title', 'description', 'price', 'image_url', 'category_id'];

const MAX_INT = 2147483647;

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function badRequest(res, message, details) {
  return res.status(400).json(details ? { error: message, details } : { error: message });
}

function parseId(raw) {
  if (!/^\d+$/.test(raw)) return null;
  const id = Number(raw);
  return id >= 1 && id <= MAX_INT ? id : null;
}

// Valida los campos recibidos. Con partial=true (PUT) solo valida los que vengan en el body.
function validate(body, partial) {
  const errors = [];
  const values = {};
  const has = (k) => Object.prototype.hasOwnProperty.call(body, k);

  // title
  if (has('title')) {
    if (typeof body.title !== 'string' || body.title.trim() === '') {
      errors.push('title debe ser un texto no vacío');
    } else if (body.title.trim().length > 255) {
      errors.push('title no puede superar 255 caracteres');
    } else {
      values.title = body.title.trim();
    }
  } else if (!partial) {
    errors.push('title es obligatorio');
  }

  // price
  if (has('price')) {
    const n =
      typeof body.price === 'number' || (typeof body.price === 'string' && body.price.trim() !== '')
        ? Number(body.price)
        : NaN;
    if (!Number.isFinite(n) || n < 0) {
      errors.push('price debe ser un número mayor o igual a 0');
    } else if (n > 99999999.99) {
      errors.push('price supera el máximo permitido (99999999.99)');
    } else {
      values.price = Math.round(n * 100) / 100;
    }
  } else if (!partial) {
    errors.push('price es obligatorio');
  }

  // stock
  if (has('stock')) {
    if (!Number.isInteger(body.stock) || body.stock < 0 || body.stock > MAX_INT) {
      errors.push('stock debe ser un entero mayor o igual a 0');
    } else {
      values.stock = body.stock;
    }
  } else if (!partial) {
    values.stock = 0;
  }

  // description (opcional, admite null)
  if (has('description')) {
    if (body.description !== null && typeof body.description !== 'string') {
      errors.push('description debe ser texto o null');
    } else {
      values.description = body.description;
    }
  }

  // image_url (opcional, admite null)
  if (has('image_url')) {
    if (body.image_url !== null && (typeof body.image_url !== 'string' || body.image_url.length > 500)) {
      errors.push('image_url debe ser texto de máximo 500 caracteres o null');
    } else {
      values.image_url = body.image_url;
    }
  }

  // category_id (opcional, admite null)
  if (has('category_id')) {
    if (body.category_id !== null && (!Number.isInteger(body.category_id) || body.category_id < 1 || body.category_id > MAX_INT)) {
      errors.push('category_id debe ser un entero positivo o null');
    } else {
      values.category_id = body.category_id;
    }
  }

  return { errors, values };
}

function isObject(body) {
  return body !== null && typeof body === 'object' && !Array.isArray(body);
}

// Error de llave foránea: la categoría no existe.
function isFkViolation(err) {
  return err && err.code === '23503';
}

// GET /api/products
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { rows } = await pool.query(`SELECT ${COLUMNS} FROM products ORDER BY id`);
    res.status(200).json(rows);
  })
);

// GET /api/products/:id
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (id === null) return badRequest(res, 'El id debe ser un entero positivo');

    const { rows } = await pool.query(`SELECT ${COLUMNS} FROM products WHERE id = $1`, [id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Producto no encontrado' });
    res.status(200).json(rows[0]);
  })
);

// POST /api/products
router.post(
  '/',
  asyncHandler(async (req, res) => {
    if (!isObject(req.body)) return badRequest(res, 'El cuerpo debe ser un objeto JSON');

    const { errors, values } = validate(req.body, false);
    if (errors.length) return badRequest(res, 'Datos inválidos', errors);

    try {
      const { rows } = await pool.query(
        `INSERT INTO products (title, description, price, stock, image_url, category_id, sync_status)
         VALUES ($1, $2, $3, $4, $5, $6, 'LOCAL_ONLY')
         RETURNING ${COLUMNS}`,
        [
          values.title,
          values.description ?? null,
          values.price,
          values.stock,
          values.image_url ?? null,
          values.category_id ?? null,
        ]
      );
      res.status(201).json(rows[0]);
    } catch (err) {
      if (isFkViolation(err)) return badRequest(res, 'category_id no existe');
      throw err;
    }
  })
);

// PUT /api/products/:id
router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (id === null) return badRequest(res, 'El id debe ser un entero positivo');
    if (!isObject(req.body)) return badRequest(res, 'El cuerpo debe ser un objeto JSON');

    const { errors, values } = validate(req.body, true);
    if (errors.length) return badRequest(res, 'Datos inválidos', errors);

    const fields = Object.keys(values);
    if (fields.length === 0) {
      return badRequest(res, 'Envía al menos un campo a actualizar (title, description, price, stock, image_url, category_id)');
    }

    const current = await pool.query(`SELECT ${COLUMNS} FROM products WHERE id = $1`, [id]);
    if (current.rows.length === 0) return res.status(404).json({ error: 'Producto no encontrado' });
    const product = current.rows[0];

    const changesSyncedData = SYNCED_FIELDS.some((f) => f in values && values[f] !== product[f]);
    if (product.sync_status === 'SYNCHRONIZED' && changesSyncedData) {
      values.sync_status = 'OUT_OF_SYNC';
    }

    const keys = Object.keys(values);
    const sets = keys.map((k, i) => `${k} = $${i + 1}`);
    sets.push('updated_at = NOW()');
    const params = keys.map((k) => values[k]);
    params.push(id);

    try {
      const { rows } = await pool.query(
        `UPDATE products SET ${sets.join(', ')} WHERE id = $${params.length} RETURNING ${COLUMNS}`,
        params
      );
      res.status(200).json(rows[0]);
    } catch (err) {
      if (isFkViolation(err)) return badRequest(res, 'category_id no existe');
      throw err;
    }
  })
);

// DELETE /api/products/:id
router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (id === null) return badRequest(res, 'El id debe ser un entero positivo');

    const { rowCount } = await pool.query('DELETE FROM products WHERE id = $1', [id]);
    if (rowCount === 0) return res.status(404).json({ error: 'Producto no encontrado' });
    res.status(200).json({ message: 'Producto eliminado correctamente' });
  })
);

module.exports = router;
