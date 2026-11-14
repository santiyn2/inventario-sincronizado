// ============================================================
//  app.js  —  Frontend del inventario (JavaScript básico)
//  Comunicación con la API interna mediante fetch.
// ============================================================

// Nginx reenvía /api/ al backend (http://backend:3000)
const API = '/api';

// Referencias a elementos del HTML
const cuerpoTabla = document.getElementById('cuerpo-tabla');
const mensaje = document.getElementById('mensaje');

// Muestra un texto de éxito o error en el párrafo #mensaje
function mostrarMensaje(texto, tipo) {
  mensaje.textContent = texto;
  mensaje.className = 'mensaje ' + tipo; // "exito" o "error"
  mensaje.hidden = false;
}

// Lee los valores del formulario y devuelve un objeto simple
function obtenerDatosFormulario() {
  return {
    title: document.getElementById('titulo').value.trim(),
    price: Number(document.getElementById('precio').value),
    stock: Number(document.getElementById('stock').value),
    category_id: Number(document.getElementById('categoria').value),
    description: document.getElementById('descripcion').value.trim(),
    image_url: document.getElementById('imagen').value.trim(),
  };
}

// Deja el formulario listo para crear un producto nuevo
function limpiarFormulario() {
  document.getElementById('formulario-producto').reset();
  document.getElementById('producto-id').value = '';
  document.getElementById('titulo-formulario').textContent = 'Nuevo producto';
}

// ============================================================
//  LEER PRODUCTOS — GET /api/products
// ============================================================
async function cargarProductos() {
  try {
    const respuesta = await fetch(API + '/products');

    if (!respuesta.ok) {
      throw new Error('Error HTTP ' + respuesta.status);
    }

    const productos = await respuesta.json();

    cuerpoTabla.innerHTML = '';

    if (productos.length === 0) {
      cuerpoTabla.innerHTML =
        '<tr><td colspan="8" class="tabla-vacia">No hay productos registrados</td></tr>';
      return;
    }

    productos.forEach(function (producto) {
      const fila = document.createElement('tr');

      fila.innerHTML =
        '<td>' + producto.id + '</td>' +
        '<td>' + (producto.image_url
          ? '<img src="' + producto.image_url + '" alt="imagen">'
          : '—') + '</td>' +
        '<td>' + producto.title + '</td>' +
        '<td>$' + Number(producto.price).toFixed(2) + '</td>' +
        '<td>' + producto.stock + '</td>' +
        '<td>' + (producto.category_name || '—') + '</td>' +
        '<td><span class="estado ' + producto.sync_status + '">' +
          producto.sync_status + '</span></td>' +
        '<td>' +
          '<button class="btn btn-editar" data-id="' + producto.id + '">Editar</button> ' +
          '<button class="btn btn-eliminar" data-id="' + producto.id + '">Eliminar</button>' +
        '</td>';

      cuerpoTabla.appendChild(fila);
    });
  } catch (error) {
    mostrarMensaje('No se pudieron cargar los productos: ' + error.message, 'error');
  }
}

// ============================================================
//  CREAR PRODUCTO — POST /api/products
//  Si el formulario tiene un id, en realidad es una edición.
// ============================================================
async function crearProducto(evento) {
  evento.preventDefault();

  const id = document.getElementById('producto-id').value;

  if (id !== '') {
    await actualizarProducto(id);
    return;
  }

  const precioTexto = document.getElementById('precio').value;
  const stockTexto = document.getElementById('stock').value;
  const datos = obtenerDatosFormulario();

  if (!datos.title || precioTexto === '' || stockTexto === '' || !datos.category_id) {
    mostrarMensaje('Complete título, precio, stock y categoría.', 'error');
    return;
  }

  try {
    const respuesta = await fetch(API + '/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos),
    });

    if (!respuesta.ok) {
      throw new Error('Error HTTP ' + respuesta.status);
    }

    limpiarFormulario();
    await cargarProductos();
    mostrarMensaje('Producto creado correctamente.', 'exito');
  } catch (error) {
    mostrarMensaje('No se pudo crear el producto: ' + error.message, 'error');
  }
}

// ============================================================
//  ACTUALIZAR PRODUCTO — PUT /api/products/:id
// ============================================================
async function actualizarProducto(id) {
  const precioTexto = document.getElementById('precio').value;
  const stockTexto = document.getElementById('stock').value;
  const datos = obtenerDatosFormulario();

  if (!datos.title || precioTexto === '' || stockTexto === '' || !datos.category_id) {
    mostrarMensaje('Complete título, precio, stock y categoría.', 'error');
    return;
  }

  try {
    const respuesta = await fetch(API + '/products/' + id, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos),
    });

    if (!respuesta.ok) {
      throw new Error('Error HTTP ' + respuesta.status);
    }

    limpiarFormulario();
    await cargarProductos();
    mostrarMensaje('Producto actualizado correctamente.', 'exito');
  } catch (error) {
    mostrarMensaje('No se pudo actualizar el producto: ' + error.message, 'error');
  }
}

// ============================================================
//  ELIMINAR PRODUCTO — DELETE /api/products/:id
// ============================================================
async function eliminarProducto(id) {
  if (!confirm('¿Seguro que desea eliminar este producto?')) {
    return;
  }

  try {
    const respuesta = await fetch(API + '/products/' + id, {
      method: 'DELETE',
    });

    if (!respuesta.ok) {
      throw new Error('Error HTTP ' + respuesta.status);
    }

    await cargarProductos();
    mostrarMensaje('Producto eliminado correctamente.', 'exito');
  } catch (error) {
    mostrarMensaje('No se pudo eliminar el producto: ' + error.message, 'error');
  }
}

// ============================================================
//  SINCRONIZAR — POST /api/sync
// ============================================================
async function sincronizar() {
  try {
    const respuesta = await fetch(API + '/sync', { method: 'POST' });

    if (!respuesta.ok) {
      throw new Error('Error HTTP ' + respuesta.status);
    }

    const datos = await respuesta.json();

    mostrarMensaje(
      'Sincronización ' + datos.status +
      ': ' + datos.records_updated + ' actualizados de ' +
      datos.records_processed + ' procesados.',
      'exito'
    );

    await cargarProductos();
  } catch (error) {
    mostrarMensaje('No se pudo sincronizar: ' + error.message, 'error');
  }
}

// ============================================================
//  PREPARAR EDICIÓN — carga un producto en el formulario
// ============================================================
async function prepararEdicion(id) {
  try {
    const respuesta = await fetch(API + '/products/' + id);

    if (!respuesta.ok) {
      throw new Error('Error HTTP ' + respuesta.status);
    }

    const producto = await respuesta.json();

    document.getElementById('producto-id').value = producto.id;
    document.getElementById('titulo').value = producto.title;
    document.getElementById('precio').value = producto.price;
    document.getElementById('stock').value = producto.stock;
    document.getElementById('categoria').value = producto.category_id;
    document.getElementById('descripcion').value = producto.description || '';
    document.getElementById('imagen').value = producto.image_url || '';
    document.getElementById('titulo-formulario').textContent = 'Editar producto';

    window.scrollTo(0, 0);
  } catch (error) {
    mostrarMensaje('No se pudo cargar el producto: ' + error.message, 'error');
  }
}

// ============================================================
//  INICIO
// ============================================================
document.addEventListener('DOMContentLoaded', function () {
  cargarProductos();

  document
    .getElementById('formulario-producto')
    .addEventListener('submit', crearProducto);

  document
    .getElementById('btn-sincronizar')
    .addEventListener('click', sincronizar);

  document
    .getElementById('btn-cancelar')
    .addEventListener('click', limpiarFormulario);

  // Los botones Editar/Eliminar se crean con la tabla:
  // se escucha el clic en todo el tbody (delegación de eventos).
  cuerpoTabla.addEventListener('click', function (evento) {
    const id = evento.target.dataset.id;

    if (!id) {
      return;
    }

    if (evento.target.classList.contains('btn-editar')) {
      prepararEdicion(id);
    }

    if (evento.target.classList.contains('btn-eliminar')) {
      eliminarProducto(id);
    }
  });
});
