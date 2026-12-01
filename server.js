require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const methodOverride = require('method-override');
const connectDB = require('./config/db');
const Message = require('./models/Message');

const app = express();
connectDB();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('trust proxy', 1);

app.use(express.urlencoded({ extended: true }));
app.use(methodOverride('_method'));
app.use(express.static(path.join(__dirname, 'public')));
// Ruta de salud (para que la plataforma de despliegue compruebe que la app responde)
app.get('/salud', (req, res) => res.status(200).send('ok'));

app.use(session({
  secret: process.env.SESSION_SECRET || 'dev-secret',
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({ mongoUrl: process.env.MONGODB_URI }),
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: 1000 * 60 * 60 * 8, secure: process.env.NODE_ENV === 'production' }
}));

// Variables disponibles en todas las vistas
app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  res.locals.flash = req.session.flash || null;
  delete req.session.flash;
  res.locals.fecha = (d) => new Date(d).toLocaleDateString('es-CO', { timeZone: 'UTC' });
  res.locals.inputFecha = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
  res.locals.fechaHora = (d) => new Date(d).toLocaleString('es-CO', { timeZone: 'America/Bogota', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  res.locals.entregaTxt = { recoger: 'Recoger en el sitio', enviar: 'Envío a domicilio', ambas: 'Recoger o envío' };
  res.locals.entregaIco = { recoger: 'bi-bag-check', enviar: 'bi-truck', ambas: 'bi-arrow-left-right' };
  res.locals.estadoTxt = { disponible: 'Disponible', solicitado: 'Solicitado', reservado: 'Reservado', entregado: 'Entregado' };
  next();
});

// Mensajes sin leer (para la insignia del menú)
app.use(async (req, res, next) => {
  res.locals.noLeidos = 0;
  if (req.session.user) {
    try { res.locals.noLeidos = await Message.countDocuments({ destinatario: req.session.user.id, leido: false }); } catch (e) { /* no bloquea la página */ }
  }
  next();
});

app.use('/', require('./routes/auth'));
app.use('/mensajes', require('./routes/messages'));
app.use('/donaciones', require('./routes/donations'));
app.use('/', require('./routes/pages'));

app.use((req, res) => res.status(404).render('error', { titulo: 'Página no encontrada', mensaje: 'La ruta que buscas no existe.' }));
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).render('error', { titulo: 'Algo salió mal', mensaje: 'Ocurrió un error inesperado. Intenta de nuevo.' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`AlimentaRed en http://localhost:${PORT}`));
