const router = require('express').Router();
const c = require('../controllers/donationController');
const { requireLogin, requireRole } = require('../middleware/auth');

const donor = requireRole('donor_citizen');
const manager = requireRole('administrator_manager');

router.use(requireLogin);
router.get('/', c.dashboard);

// CRUD del donante
router.get('/nueva', donor, c.newForm);
router.post('/', donor, c.create);
router.get('/:id/editar', donor, c.editForm);
router.put('/:id', donor, c.update);
router.delete('/:id', donor, c.destroy);

router.get('/:id', c.show);

// Acciones de la fundación
router.post('/:id/reservar', manager, c.reserve);
router.post('/:id/aceptar', donor, c.accept);
router.post('/:id/rechazar', donor, c.reject);
router.post('/:id/rechazo-visto', manager, c.rechazoVisto);
router.post('/:id/entregar', manager, c.deliver);
router.post('/:id/cancelar', manager, c.cancel);

module.exports = router;
