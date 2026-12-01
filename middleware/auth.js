exports.requireLogin = (req, res, next) => {
  if (!req.session.user) {
    req.session.flash = { tipo: 'warning', texto: 'Inicia sesión para continuar.' };
    return res.redirect('/login');
  }
  next();
};

exports.requireRole = (rol) => (req, res, next) => {
  if (!req.session.user || req.session.user.rol !== rol) {
    return res.status(403).render('error', { titulo: 'Acceso denegado', mensaje: 'No tienes permisos para esta acción.' });
  }
  next();
};

exports.guestOnly = (req, res, next) => (req.session.user ? res.redirect('/donaciones') : next());
