// Catálogo de donaciones: define qué productos pertenecen a cada categoría,
// los máximos por lote y la vigencia máxima de la fecha de retiro.
const CATALOGO = {
  'Panadería': {
    productos: ['Pan variado', 'Pan tajado', 'Pan francés', 'Pandebono', 'Almojábanas', 'Arepas', 'Croissants', 'Tortas y ponqués'],
    max: { kg: 100, unidades: 500 }, maxDias: 5
  },
  'Frutas y verduras': {
    productos: ['Banano', 'Plátano', 'Manzana', 'Naranja', 'Mandarina', 'Mango', 'Papaya', 'Piña', 'Fresas', 'Aguacate', 'Tomate', 'Cebolla', 'Zanahoria', 'Papa', 'Yuca', 'Lechuga', 'Repollo', 'Pimentón', 'Habichuela', 'Frutas variadas', 'Verduras variadas'],
    max: { kg: 300, unidades: 500 }, maxDias: 10
  },
  'Lácteos': {
    productos: ['Leche', 'Yogur', 'Kumis', 'Queso', 'Cuajada', 'Mantequilla', 'Crema de leche', 'Postres lácteos'],
    max: { kg: 100, unidades: 300 }, maxDias: 30
  },
  'Carnes': {
    productos: ['Pollo', 'Carne de res', 'Carne de cerdo', 'Pescado', 'Embutidos'],
    max: { kg: 100, unidades: 200 }, maxDias: 5
  },
  'Granos y abarrotes': {
    productos: ['Arroz', 'Frijol', 'Lentejas', 'Garbanzos', 'Pasta', 'Harina', 'Azúcar', 'Sal', 'Aceite', 'Panela', 'Cereales', 'Galletas', 'Chocolate', 'Café', 'Atún enlatado', 'Enlatados variados'],
    max: { kg: 500, unidades: 500 }, maxDias: 180
  },
  'Comida preparada': {
    productos: ['Almuerzos', 'Platos del día', 'Sopas', 'Ensaladas', 'Sándwiches', 'Empanadas', 'Jugos naturales', 'Postres'],
    max: { kg: 50, unidades: 200 }, maxDias: 2
  },
  'Otros': {
    productos: [], // el donante escribe el nombre
    max: { kg: 100, unidades: 200 }, maxDias: 60
  }
};

const DIA = 24 * 60 * 60 * 1000;

// Valida que la donación tenga sentido. Devuelve { errores, valores }.
function validar(body) {
  const errores = [];
  const categoria = body.categoria;
  const cfg = CATALOGO[categoria];
  if (!cfg) return { errores: ['Selecciona una categoría válida.'], valores: null };

  // Producto
  let producto;
  if (categoria === 'Otros') {
    producto = (body.productoOtro || '').trim();
    if (!/^[\p{L}\p{N} .,'()-]{3,60}$/u.test(producto) || !/\p{L}{3}/u.test(producto)) {
      errores.push('Escribe un nombre de producto válido (entre 3 y 60 caracteres).');
    }
  } else {
    producto = (body.producto || '').trim();
    if (!cfg.productos.includes(producto)) {
      errores.push(`"${producto || 'sin producto'}" no corresponde a la categoría ${categoria}. Elige un producto de la lista.`);
    }
  }

  // Unidad y cantidad
  const unidad = body.unidad;
  const cantidad = Number(body.cantidad);
  if (!['kg', 'unidades'].includes(unidad)) {
    errores.push('Selecciona una unidad válida.');
  } else if (!Number.isFinite(cantidad) || cantidad <= 0) {
    errores.push('La cantidad debe ser un número mayor que 0.');
  } else {
    if (unidad === 'unidades' && !Number.isInteger(cantidad)) errores.push('Las unidades deben ser un número entero.');
    if (unidad === 'kg' && cantidad < 0.1) errores.push('El mínimo es 0.1 kg.');
    if (cantidad > cfg.max[unidad]) {
      errores.push(`La cantidad máxima por lote de ${categoria} es ${cfg.max[unidad]} ${unidad}. Si tienes más, publica varios lotes.`);
    }
  }

  // Fecha máxima de retiro
  const fecha = new Date(body.fechaVencimiento);
  const ahora = new Date(); ahora.setUTCHours(0, 0, 0, 0);
  if (Number.isNaN(fecha.getTime())) {
    errores.push('Ingresa una fecha máxima de retiro válida.');
  } else if (fecha < new Date(ahora.getTime() - DIA)) {
    errores.push('La fecha máxima de retiro no puede estar en el pasado.');
  } else if (fecha > new Date(ahora.getTime() + (cfg.maxDias + 1) * DIA)) {
    errores.push(`Para ${categoria} la fecha de retiro no puede pasar de ${cfg.maxDias} días desde hoy.`);
  }

  const entrega = body.entrega;
  if (!['recoger', 'enviar', 'ambas'].includes(entrega)) errores.push('Elige cómo se entregará el lote: recoger, enviar o ambas.');

  const observaciones = (body.observaciones || '').trim().slice(0, 300);
  return { errores, valores: { producto, categoria, cantidad, unidad, fechaVencimiento: body.fechaVencimiento, entrega, observaciones } };
}

module.exports = { CATALOGO, validar };
