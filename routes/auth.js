const router = require('express').Router();
const c = require('../controllers/authController');
const { guestOnly } = require('../middleware/auth');

router.get('/', c.home);
router.get('/registro', guestOnly, c.showRegister);
router.post('/registro', guestOnly, c.register);
router.get('/login', guestOnly, c.showLogin);
router.post('/login', guestOnly, c.login);
router.post('/logout', c.logout);

module.exports = router;
