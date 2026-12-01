const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  nombre: { type: String, required: [true, 'El nombre es obligatorio'], trim: true, minlength: 2, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, match: [/^\S+@\S+\.\S+$/, 'Correo no válido'] },
  password: { type: String, required: true },
  rol: { type: String, enum: ['donor_citizen', 'administrator_manager'], default: 'donor_citizen' },
  organizacion: { type: String, trim: true, maxlength: 100 }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
