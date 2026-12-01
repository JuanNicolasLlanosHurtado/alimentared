const mongoose = require('mongoose');
const ref = (modelo, extra = {}) => ({ type: mongoose.Schema.Types.ObjectId, ref: modelo, ...extra });

// Un hilo de conversación = una donación + una fundación (el donante es el dueño del lote)
const messageSchema = new mongoose.Schema({
  donacion: ref('Donation', { required: true, index: true }),
  donante: ref('User', { required: true }),
  fundacion: ref('User', { required: true }),
  remitente: ref('User', { default: null }),        // null cuando es un aviso del sistema
  destinatario: ref('User', { required: true, index: true }),
  texto: { type: String, required: true, trim: true, maxlength: 500 },
  tipo: { type: String, enum: ['usuario', 'sistema'], default: 'usuario' },
  leido: { type: Boolean, default: false }
}, { timestamps: true });

messageSchema.index({ donante: 1, fundacion: 1, createdAt: -1 });

module.exports = mongoose.model('Message', messageSchema);
