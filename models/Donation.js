const mongoose = require('mongoose');

const donationSchema = new mongoose.Schema({
  producto: { type: String, required: [true, 'El producto es obligatorio'], trim: true, maxlength: 100 },
  categoria: { type: String, required: true, enum: ['Panadería', 'Frutas y verduras', 'Lácteos', 'Carnes', 'Granos y abarrotes', 'Comida preparada', 'Otros'] },
  cantidad: { type: Number, required: [true, 'La cantidad es obligatoria'], min: [0.1, 'La cantidad debe ser mayor que 0'], max: [1000, 'La cantidad es demasiado grande'] },
  unidad: { type: String, enum: ['kg', 'unidades'], default: 'kg' },
  fechaVencimiento: { type: Date, required: [true, 'La fecha máxima de retiro es obligatoria'] },
  observaciones: { type: String, trim: true, maxlength: 300 },
  entrega: { type: String, enum: ['recoger', 'enviar', 'ambas'], default: 'recoger' },
  estado: { type: String, enum: ['disponible', 'solicitado', 'reservado', 'entregado'], default: 'disponible' },
  donante: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  reservadoPor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  // Solicitudes que el donante rechazó (la fundación las ve como aviso hasta que pulsa "Entendido")
  rechazos: [{
    fundacion: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    motivo: { type: String, trim: true, maxlength: 200 },
    fecha: { type: Date, default: Date.now },
    visto: { type: Boolean, default: false }
  }]
}, { timestamps: true });

module.exports = mongoose.model('Donation', donationSchema);
