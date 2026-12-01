const router = require('express').Router();
const c = require('../controllers/pageController');
const { requireLogin } = require('../middleware/auth');

router.get('/acerca', c.about);
router.get('/reportes', requireLogin, c.reports);
router.get('/historial', requireLogin, c.history);
router.get('/perfil', requireLogin, c.profile);
router.put('/perfil', requireLogin, c.updateProfile);
router.put('/perfil/clave', requireLogin, c.changePassword);

module.exports = router;
