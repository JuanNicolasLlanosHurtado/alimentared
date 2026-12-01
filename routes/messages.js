const router = require('express').Router();
const c = require('../controllers/messageController');
const { requireLogin } = require('../middleware/auth');

router.use(requireLogin);
router.get('/', c.inbox);
router.get('/:donacion/:fundacion', c.thread);
router.post('/:donacion/:fundacion', c.send);

module.exports = router;
