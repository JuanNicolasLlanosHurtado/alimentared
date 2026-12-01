const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const Donation = require('../models/Donation');
const User = require('../models/User');

const hoy = () => { const d = new Date(); d.setUTCHours(0, 0, 0, 0); return d; };
const flash = (req, tipo, texto) => { req.session.flash = { tipo, texto }; };
const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

exports.about = (req, res) => res.render('about');

// ---------- Reportes ----------
exports.reports = async (req, res, next) => {
  try {
    const u = req.session.user;
    const uid = new mongoose.Types.ObjectId(u.id);
    const esDonante = u.rol === 'donor_citizen';
    const match = esDonante ? { donante: uid } : { reservadoPor: uid };

    const desde = new Date();
    desde.setUTCDate(1); desde.setUTCHours(0, 0, 0, 0);
    desde.setUTCMonth(desde.getUTCMonth() - 5);

    const [porEstado, porCategoria, porMes, entregados, recientes, globales, donantes, fundaciones] = await Promise.all([
      Donation.aggregate([{ $match: match }, { $group: { _id: '$estado', total: { $sum: 1 } } }]),
      Donation.aggregate([{ $match: match }, { $group: { _id: '$categoria', total: { $sum: 1 } } }, { $sort: { total: -1 } }]),
      Donation.aggregate([{ $match: { ...match, createdAt: { $gte: desde } } }, { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, total: { $sum: 1 } } }]),
      Donation.aggregate([{ $match: { ...match, estado: 'entregado' } }, { $group: { _id: '$unidad', cantidad: { $sum: '$cantidad' } } }]),
      Donation.find(match).populate('donante', 'nombre organizacion').populate('reservadoPor', 'nombre organizacion').sort({ updatedAt: -1 }).limit(8),
      Donation.aggregate([{ $match: { estado: 'entregado' } }, { $group: { _id: '$unidad', cantidad: { $sum: '$cantidad' }, lotes: { $sum: 1 } } }]),
      User.countDocuments({ rol: 'donor_citizen' }),
      User.countDocuments({ rol: 'administrator_manager' })
    ]);

    const cuenta = (e) => (porEstado.find((x) => x._id === e) || { total: 0 }).total;
    const suma = (arr, unidad, campo = 'cantidad') => (arr.find((x) => x._id === unidad) || { [campo]: 0 })[campo];

    // Últimos 6 meses (rellena con 0 los meses sin lotes)
    const etiquetasMes = []; const valoresMes = [];
    for (let i = 0; i < 6; i++) {
      const f = new Date(desde); f.setUTCMonth(desde.getUTCMonth() + i);
      const clave = `${f.getUTCFullYear()}-${String(f.getUTCMonth() + 1).padStart(2, '0')}`;
      etiquetasMes.push(`${MESES[f.getUTCMonth()]} ${f.getUTCFullYear()}`);
      valoresMes.push((porMes.find((x) => x._id === clave) || { total: 0 }).total);
    }

    const kpis = {
      total: cuenta('disponible') + cuenta('solicitado') + cuenta('reservado') + cuenta('entregado'),
      disponible: cuenta('disponible'), solicitado: cuenta('solicitado'), reservado: cuenta('reservado'), entregado: cuenta('entregado'),
      kg: suma(entregados, 'kg'), unidades: suma(entregados, 'unidades')
    };
    const global = {
      lotes: globales.reduce((a, g) => a + g.lotes, 0),
      kg: suma(globales, 'kg'), unidades: suma(globales, 'unidades'), donantes, fundaciones
    };
    const datos = {
      estados: [kpis.disponible, kpis.solicitado, kpis.reservado, kpis.entregado],
      categorias: { labels: porCategoria.map((c) => c._id), values: porCategoria.map((c) => c.total) },
      meses: { labels: etiquetasMes, values: valoresMes }
    };
    res.render('reports', { kpis, global, datos, recientes, esDonante });
  } catch (err) { next(err); }
};

// ---------- Historial ----------
exports.history = async (req, res, next) => {
  try {
    const u = req.session.user;
    const query = u.rol === 'donor_citizen'
      ? { donante: u.id, $or: [{ estado: 'entregado' }, { estado: 'disponible', fechaVencimiento: { $lt: hoy() } }] }
      : { reservadoPor: u.id, estado: 'entregado' };
    const items = await Donation.find(query).populate('donante', 'nombre organizacion').populate('reservadoPor', 'nombre organizacion').sort({ updatedAt: -1 }).limit(100);
    res.render('history', { items });
  } catch (err) { next(err); }
};

// ---------- Perfil ----------
exports.profile = async (req, res, next) => {
  try {
    const p = await User.findById(req.session.user.id);
    res.render('profile', { p, errores: [] });
  } catch (err) { next(err); }
};

exports.updateProfile = async (req, res, next) => {
  try {
    const p = await User.findById(req.session.user.id);
    const nombre = (req.body.nombre || '').trim();
    if (nombre.length < 2) return res.status(400).render('profile', { p, errores: ['El nombre debe tener al menos 2 caracteres.'] });
    p.nombre = nombre;
    p.organizacion = (req.body.organizacion || '').trim();
    await p.save();
    req.session.user.nombre = p.nombre;
    flash(req, 'success', 'Perfil actualizado.');
    res.redirect('/perfil');
  } catch (err) { next(err); }
};

exports.changePassword = async (req, res, next) => {
  try {
    const p = await User.findById(req.session.user.id);
    const { actual, nueva, confirmar } = req.body;
    const errores = [];
    if (!(await bcrypt.compare(actual || '', p.password))) errores.push('La contraseña actual no es correcta.');
    if (!nueva || nueva.length < 6) errores.push('La nueva contraseña debe tener al menos 6 caracteres.');
    if (nueva !== confirmar) errores.push('La confirmación no coincide.');
    if (errores.length) return res.status(400).render('profile', { p, errores });
    p.password = await bcrypt.hash(nueva, 10);
    await p.save();
    flash(req, 'success', 'Contraseña actualizada.');
    res.redirect('/perfil');
  } catch (err) { next(err); }
};
