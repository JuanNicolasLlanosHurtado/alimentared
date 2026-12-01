const bcrypt = require('bcryptjs');
const User = require('../models/User');

const ROLES = ['donor_citizen', 'administrator_manager'];

exports.home = (req, res) => res.render('index');
exports.showRegister = (req, res) => res.render('register', { datos: {}, errores: [] });
exports.showLogin = (req, res) => res.render('login', { datos: {}, errores: [] });

exports.register = async (req, res, next) => {
  const { nombre, email, password, rol, organizacion } = req.body;
  const errores = [];
  if (!nombre || nombre.trim().length < 2) errores.push('El nombre debe tener al menos 2 caracteres.');
  if (!/^\S+@\S+\.\S+$/.test(email || '')) errores.push('Ingresa un correo válido.');
  if (!password || password.length < 6) errores.push('La contraseña debe tener al menos 6 caracteres.');
  if (!ROLES.includes(rol)) errores.push('Selecciona un tipo de perfil válido.');
  if (errores.length) return res.status(400).render('register', { datos: req.body, errores });
  try {
    if (await User.findOne({ email: email.toLowerCase() })) {
      return res.status(400).render('register', { datos: req.body, errores: ['Ese correo ya está registrado.'] });
    }
    const hash = await bcrypt.hash(password, 10);
    await User.create({ nombre, email, password: hash, rol, organizacion });
    req.session.flash = { tipo: 'success', texto: '¡Cuenta creada! Ya puedes iniciar sesión.' };
    res.redirect('/login');
  } catch (err) { next(err); }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const u = await User.findOne({ email: (email || '').toLowerCase() });
    if (!u || !(await bcrypt.compare(password || '', u.password))) {
      return res.status(401).render('login', { datos: req.body, errores: ['Correo o contraseña incorrectos.'] });
    }
    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.user = { id: u._id.toString(), nombre: u.nombre, rol: u.rol };
      req.session.flash = { tipo: 'success', texto: `¡Hola, ${u.nombre}!` };
      res.redirect('/donaciones');
    });
  } catch (err) { next(err); }
};

exports.logout = (req, res) => req.session.destroy(() => res.redirect('/'));
