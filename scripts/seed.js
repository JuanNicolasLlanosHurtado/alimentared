// Crea las cuentas de demostración (donante y fundación) con lotes de ejemplo en distintos estados.
// Uso: npm run seed   (se puede ejecutar varias veces; reemplaza solo los datos de las cuentas demo)
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Donation = require('../models/Donation');
const Message = require('../models/Message');

const DEMO = { donante: 'donante.demo@alimentared.com', fundacion: 'fundacion.demo@alimentared.com', clave: 'Demo2026*' };
const dias = (n) => { const d = new Date(); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() + n); return d; };

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);

  // Limpia datos demo anteriores
  const previos = await User.find({ email: { $in: [DEMO.donante, DEMO.fundacion] } }).select('_id');
  const ids = previos.map((u) => u._id);
  await Message.deleteMany({ $or: [{ donante: { $in: ids } }, { fundacion: { $in: ids } }] });
  await Donation.deleteMany({ donante: { $in: ids } });
  await User.deleteMany({ _id: { $in: ids } });

  const password = await bcrypt.hash(DEMO.clave, 10);
  const donante = await User.create({ nombre: 'Panadería Demo', email: DEMO.donante, password, rol: 'donor_citizen', organizacion: 'Panadería Demo' });
  const fundacion = await User.create({ nombre: 'Fundación Demo', email: DEMO.fundacion, password, rol: 'administrator_manager', organizacion: 'Fundación Demo' });

  const base = { donante: donante._id };
  const [, , solicitado, reservado, entregado] = await Donation.create([
    { ...base, producto: 'Pan variado', categoria: 'Panadería', cantidad: 40, unidad: 'unidades', fechaVencimiento: dias(1), entrega: 'ambas', observaciones: 'Pan del día, empacado' },
    { ...base, producto: 'Banano', categoria: 'Frutas y verduras', cantidad: 25, unidad: 'kg', fechaVencimiento: dias(3), entrega: 'recoger' },
    { ...base, producto: 'Yogur', categoria: 'Lácteos', cantidad: 30, unidad: 'unidades', fechaVencimiento: dias(5), entrega: 'enviar', estado: 'solicitado', reservadoPor: fundacion._id },
    { ...base, producto: 'Arroz', categoria: 'Granos y abarrotes', cantidad: 50, unidad: 'kg', fechaVencimiento: dias(30), entrega: 'recoger', estado: 'reservado', reservadoPor: fundacion._id },
    { ...base, producto: 'Almuerzos', categoria: 'Comida preparada', cantidad: 20, unidad: 'unidades', fechaVencimiento: dias(1), entrega: 'recoger', estado: 'entregado', reservadoPor: fundacion._id }
  ]);

  const msg = (d, remitente, destinatario, texto, tipo = 'usuario') => ({ donacion: d._id, donante: donante._id, fundacion: fundacion._id, remitente, destinatario, texto, tipo });
  await Message.create([
    msg(solicitado, null, donante._id, 'Fundación Demo solicitó "Yogur". Acepta o rechaza la solicitud.', 'sistema'),
    msg(reservado, null, fundacion._id, 'Tu solicitud de "Arroz" fue aceptada. Coordina la recogida por este chat.', 'sistema'),
    msg(reservado, fundacion._id, donante._id, 'Hola, ¿a qué hora podemos recoger el arroz?'),
    msg(entregado, null, donante._id, 'Fundación Demo marcó "Almuerzos" como entregado. ¡Gracias por donar!', 'sistema')
  ]);

  console.log('Cuentas de demostración listas:');
  console.log(`  Donante:   ${DEMO.donante}  /  ${DEMO.clave}`);
  console.log(`  Fundación: ${DEMO.fundacion}  /  ${DEMO.clave}`);
  await mongoose.disconnect();
})().catch((err) => { console.error(err); process.exit(1); });
