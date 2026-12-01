const mongoose = require('mongoose');
const Donation = require('../models/Donation');
const Message = require('../models/Message');
const User = require('../models/User');
const { CATALOGO, validar } = require('../config/catalogo');

const hoy = () => { const d = new Date(); d.setUTCHours(0, 0, 0, 0); return d; };
const flash = (req, tipo, texto) => { req.session.flash = { tipo, texto }; };
const nombreDe = async (id) => { const u = await User.findById(id).select('nombre organizacion'); return u ? (u.organizacion || u.nombre) : 'Una fundación'; };
// Aviso automático dentro del chat entre el donante y la fundación
const sistema = (d, fundacionId, destinatarioId, texto) => Message.create({ donacion: d._id, donante: d.donante, fundacion: fundacionId, remitente: null, destinatario: destinatarioId, texto: texto.slice(0, 500), tipo: 'sistema' });
const volver = (req, res) => { const v = req.body.volver; res.redirect(typeof v === 'string' && /^\/[^/\\]/.test(v) ? v : '/donaciones'); };
const CATEGORIAS = Object.keys(CATALOGO);
const vistaForm = (res, status, d, errores, editando) =>
  res.status(status).render('donations/form', { d, errores, categorias: CATEGORIAS, catalogo: CATALOGO, editando });

// Panel principal según el rol
exports.dashboard = async (req, res, next) => {
  try {
    const u = req.session.user;
    if (u.rol === 'donor_citizen') {
      const donaciones = await Donation.find({ donante: u.id }).populate('reservadoPor', 'nombre organizacion').sort({ createdAt: -1 });
      const conteo = { disponible: 0, solicitado: 0, reservado: 0, entregado: 0 };
      donaciones.forEach((d) => conteo[d.estado]++);
      return res.render('donor-dashboard', { donaciones, conteo });
    }
    const { q = '', filtro = '', entrega = '' } = req.query;
    const query = { estado: 'disponible', fechaVencimiento: { $gte: hoy() } };
    if (filtro === 'pronto') { const l = hoy(); l.setUTCDate(l.getUTCDate() + 3); query.fechaVencimiento.$lte = l; }
    if (q.trim()) query.producto = new RegExp(q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    if (entrega === 'recoger') query.entrega = { $in: ['recoger', 'ambas', null] };
    if (entrega === 'enviar') query.entrega = { $in: ['enviar', 'ambas'] };
    const rechazadas = await Donation.find({ rechazos: { $elemMatch: { fundacion: u.id, visto: false } } }).populate('donante', 'nombre organizacion');
    const disponibles = await Donation.find(query).populate('donante', 'nombre organizacion').sort({ fechaVencimiento: 1 });
    const misReservas = await Donation.find({ reservadoPor: u.id, estado: { $in: ['solicitado', 'reservado'] } }).populate('donante', 'nombre organizacion').sort({ fechaVencimiento: 1 });
    res.render('admin-dashboard', { disponibles, misReservas, rechazadas, q, filtro, entrega });
  } catch (err) { next(err); }
};

exports.newForm = (req, res) => vistaForm(res, 200, {}, [], false);

exports.create = async (req, res, next) => {
  try {
    const { errores, valores } = validar(req.body);
    if (errores.length) return vistaForm(res, 400, req.body, errores, false);
    await Donation.create({ ...valores, donante: req.session.user.id });
    flash(req, 'success', 'Donación publicada correctamente.');
    res.redirect('/donaciones');
  } catch (err) {
    if (err.name === 'ValidationError') return vistaForm(res, 400, req.body, Object.values(err.errors).map((e) => e.message), false);
    next(err);
  }
};

exports.editForm = async (req, res, next) => {
  try {
    const d = await Donation.findOne({ _id: req.params.id, donante: req.session.user.id, estado: 'disponible' });
    if (!d) { flash(req, 'warning', 'Solo puedes editar tus donaciones disponibles.'); return res.redirect('/donaciones'); }
    vistaForm(res, 200, d, [], true);
  } catch (err) { next(err); }
};

exports.update = async (req, res, next) => {
  try {
    const d = await Donation.findOne({ _id: req.params.id, donante: req.session.user.id, estado: 'disponible' });
    if (!d) { flash(req, 'warning', 'Solo puedes editar tus donaciones disponibles.'); return res.redirect('/donaciones'); }
    const { errores, valores } = validar(req.body);
    if (errores.length) return vistaForm(res, 400, { ...req.body, _id: req.params.id }, errores, true);
    Object.assign(d, valores);
    await d.save();
    flash(req, 'success', 'Donación actualizada.');
    res.redirect('/donaciones');
  } catch (err) {
    if (err.name === 'ValidationError') return vistaForm(res, 400, { ...req.body, _id: req.params.id }, Object.values(err.errors).map((e) => e.message), true);
    next(err);
  }
};

exports.destroy = async (req, res, next) => {
  try {
    const r = await Donation.deleteOne({ _id: req.params.id, donante: req.session.user.id, estado: { $in: ['disponible', 'entregado'] } });
    if (r.deletedCount) await Message.deleteMany({ donacion: req.params.id });
    flash(req, r.deletedCount ? 'success' : 'warning', r.deletedCount ? 'Donación eliminada.' : 'No se puede eliminar un lote con solicitud o reserva activa.');
    res.redirect('/donaciones');
  } catch (err) { next(err); }
};

// Fundación: solicita el lote (queda pendiente hasta que el donante responda)
exports.reserve = async (req, res, next) => {
  try {
    const u = req.session.user;
    const d = await Donation.findOneAndUpdate(
      { _id: req.params.id, estado: 'disponible', fechaVencimiento: { $gte: hoy() } },
      { estado: 'solicitado', reservadoPor: u.id }
    );
    if (d) await sistema(d, u.id, d.donante, `${await nombreDe(u.id)} solicitó "${d.producto}". Acepta o rechaza la solicitud.`);
    flash(req, d ? 'success' : 'warning', d ? 'Solicitud enviada. El donante debe aceptarla; mientras tanto pueden hablar por mensajes.' : 'Ese lote ya no está disponible.');
    res.redirect('/donaciones');
  } catch (err) { next(err); }
};

// Donante: acepta la solicitud
exports.accept = async (req, res, next) => {
  try {
    const u = req.session.user;
    const d = await Donation.findOneAndUpdate({ _id: req.params.id, donante: u.id, estado: 'solicitado' }, { estado: 'reservado' });
    if (d && d.reservadoPor) await sistema(d, d.reservadoPor, d.reservadoPor, `Tu solicitud de "${d.producto}" fue aceptada. Coordina la recogida por este chat.`);
    flash(req, d ? 'success' : 'warning', d ? 'Solicitud aceptada. Coordina la recogida con la fundación.' : 'Esa solicitud ya no está pendiente.');
    volver(req, res);
  } catch (err) { next(err); }
};

// Donante: rechaza la solicitud (el lote vuelve al catálogo y la fundación recibe un aviso)
exports.reject = async (req, res, next) => {
  try {
    const u = req.session.user;
    const motivo = (req.body.motivo || '').trim().slice(0, 200);
    const d0 = await Donation.findOne({ _id: req.params.id, donante: u.id, estado: 'solicitado' });
    const d = d0 && await Donation.findOneAndUpdate(
      { _id: d0._id, estado: 'solicitado', reservadoPor: d0.reservadoPor },
      { estado: 'disponible', reservadoPor: null, $push: { rechazos: { fundacion: d0.reservadoPor, motivo } } }
    );
    if (d && d0.reservadoPor) await sistema(d, d0.reservadoPor, d0.reservadoPor, `Tu solicitud de "${d.producto}" fue rechazada.${motivo ? ' Motivo: ' + motivo : ''}`);
    flash(req, d ? 'success' : 'warning', d ? 'Solicitud rechazada. El lote vuelve a estar disponible.' : 'Esa solicitud ya no está pendiente.');
    volver(req, res);
  } catch (err) { next(err); }
};

// Fundación: marca como visto el aviso de rechazo
exports.rechazoVisto = async (req, res, next) => {
  try {
    const uid = new mongoose.Types.ObjectId(req.session.user.id);
    await Donation.updateOne({ _id: req.params.id, 'rechazos.fundacion': uid }, { $set: { 'rechazos.$[r].visto': true } }, { arrayFilters: [{ 'r.fundacion': uid }] });
    res.redirect('/donaciones');
  } catch (err) { next(err); }
};

// Fundación: marca como entregado
exports.deliver = async (req, res, next) => {
  try {
    const u = req.session.user;
    const d = await Donation.findOneAndUpdate({ _id: req.params.id, estado: 'reservado', reservadoPor: u.id }, { estado: 'entregado' });
    if (d) await sistema(d, u.id, d.donante, `${await nombreDe(u.id)} marcó "${d.producto}" como entregado. ¡Gracias por donar!`);
    flash(req, d ? 'success' : 'warning', d ? 'Lote marcado como entregado.' : 'No se pudo actualizar el lote.');
    volver(req, res);
  } catch (err) { next(err); }
};

// Fundación: cancela su solicitud o reserva
exports.cancel = async (req, res, next) => {
  try {
    const u = req.session.user;
    const d = await Donation.findOneAndUpdate({ _id: req.params.id, estado: { $in: ['solicitado', 'reservado'] }, reservadoPor: u.id }, { estado: 'disponible', reservadoPor: null });
    if (d) await sistema(d, u.id, d.donante, `${await nombreDe(u.id)} canceló su ${d.estado === 'solicitado' ? 'solicitud' : 'reserva'} de "${d.producto}". El lote vuelve a estar disponible.`);
    flash(req, d ? 'success' : 'warning', d ? 'Cancelado; el lote vuelve al catálogo.' : 'No se pudo cancelar.');
    volver(req, res);
  } catch (err) { next(err); }
};

// Detalle de una donación
exports.show = async (req, res, next) => {
  try {
    const noEncontrada = () => res.status(404).render('error', { titulo: 'Donación no encontrada', mensaje: 'Ese lote no existe o fue eliminado.' });
    if (!mongoose.isValidObjectId(req.params.id)) return noEncontrada();
    const d = await Donation.findById(req.params.id).populate('donante', 'nombre organizacion email').populate('reservadoPor', 'nombre organizacion email');
    if (!d) return noEncontrada();
    const u = req.session.user;
    const esDueno = !!d.donante && d.donante._id.toString() === u.id;
    const esReservante = !!d.reservadoPor && d.reservadoPor._id.toString() === u.id;
    const puede = esDueno || esReservante || (u.rol === 'administrator_manager' && d.estado === 'disponible');
    if (!puede) return res.status(403).render('error', { titulo: 'Acceso denegado', mensaje: 'No tienes permisos para ver este lote.' });
    res.render('donations/show', { d, esDueno, esReservante });
  } catch (err) { next(err); }
};
