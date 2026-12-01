const mongoose = require('mongoose');
const Message = require('../models/Message');
const Donation = require('../models/Donation');
const User = require('../models/User');

const fallo = (res, status, titulo, mensaje) => res.status(status).render('error', { titulo, mensaje });

// Verifica que el usuario participe en la conversación (donante dueño del lote o la fundación del hilo)
async function contexto(req, res) {
  const { donacion, fundacion } = req.params;
  const u = req.session.user;
  if (!mongoose.isValidObjectId(donacion) || !mongoose.isValidObjectId(fundacion)) { fallo(res, 404, 'Conversación no encontrada', 'Ese chat no existe.'); return null; }
  const d = await Donation.findById(donacion).populate('donante', 'nombre organizacion email');
  const f = await User.findById(fundacion).select('nombre organizacion email rol');
  if (!d || !f || f.rol !== 'administrator_manager' || !d.donante) { fallo(res, 404, 'Conversación no encontrada', 'Ese chat no existe.'); return null; }
  const esDonante = d.donante._id.toString() === u.id;
  const esFundacion = f._id.toString() === u.id;
  if (!esDonante && !esFundacion) { fallo(res, 403, 'Acceso denegado', 'No participas en esta conversación.'); return null; }
  return { d, f, esDonante };
}

// ¿Puede escribir? El donante solo responde hilos que ya existen; la fundación puede preguntar
// mientras el lote esté disponible, o si es la fundación con la solicitud/reserva actual.
async function puedeEscribir({ d, f, esDonante }) {
  const hay = await Message.exists({ donacion: d._id, fundacion: f._id });
  if (esDonante) return !!hay;
  const actual = d.reservadoPor && d.reservadoPor.toString() === f._id.toString();
  return d.estado === 'disponible' || actual || !!hay;
}

exports.inbox = async (req, res, next) => {
  try {
    const uid = req.session.user.id;
    const msgs = await Message.find({ $or: [{ donante: uid }, { fundacion: uid }] })
      .sort({ createdAt: -1 }).limit(500)
      .populate('donacion', 'producto estado').populate('donante', 'nombre organizacion').populate('fundacion', 'nombre organizacion');
    const hilos = new Map();
    msgs.forEach((m) => {
      if (!m.donacion || !m.donante || !m.fundacion) return;
      const clave = `${m.donacion._id}_${m.fundacion._id}`;
      if (!hilos.has(clave)) hilos.set(clave, { donacion: m.donacion, donante: m.donante, fundacion: m.fundacion, ultimo: m, noLeidos: 0 });
      if (m.destinatario.toString() === uid && !m.leido) hilos.get(clave).noLeidos++;
    });
    res.render('messages', { hilos: [...hilos.values()] });
  } catch (err) { next(err); }
};

exports.thread = async (req, res, next) => {
  try {
    const ctx = await contexto(req, res); if (!ctx) return;
    const { d, f, esDonante } = ctx;
    const uid = req.session.user.id;
    const mensajes = await Message.find({ donacion: d._id, fundacion: f._id }).sort({ createdAt: 1 }).populate('remitente', 'nombre organizacion');
    const r = await Message.updateMany({ donacion: d._id, fundacion: f._id, destinatario: uid, leido: false }, { leido: true });
    res.locals.noLeidos = Math.max(0, (res.locals.noLeidos || 0) - (r.modifiedCount || 0));
    const solicitudActual = !!d.reservadoPor && d.reservadoPor.toString() === f._id.toString();
    res.render('thread', { d, f, esDonante, mensajes, solicitudActual, puedeEscribir: await puedeEscribir(ctx), error: null });
  } catch (err) { next(err); }
};

exports.send = async (req, res, next) => {
  try {
    const ctx = await contexto(req, res); if (!ctx) return;
    const { d, f, esDonante } = ctx;
    const texto = (req.body.texto || '').trim();
    if (!texto || texto.length > 500) {
      req.session.flash = { tipo: 'warning', texto: 'Escribe un mensaje de máximo 500 caracteres.' };
      return res.redirect(`/mensajes/${d._id}/${f._id}`);
    }
    if (!(await puedeEscribir(ctx))) {
      req.session.flash = { tipo: 'warning', texto: 'Ya no puedes escribir en esta conversación.' };
      return res.redirect(`/mensajes/${d._id}/${f._id}`);
    }
    await Message.create({
      donacion: d._id, donante: d.donante._id, fundacion: f._id,
      remitente: req.session.user.id, destinatario: esDonante ? f._id : d.donante._id, texto
    });
    res.redirect(`/mensajes/${d._id}/${f._id}#fin`);
  } catch (err) { next(err); }
};
