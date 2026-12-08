const express = require('express');
const {
    getAllChargers,
    getNearbyChargers,
    getMyChargers,
    getSavedChargers,
    getChargerById,
    createCharger,
    updateCharger,
    toggleChargerAvailability,
    deleteCharger,
    saveCharger,
    unsaveCharger
} = require('../controllers/chargerController');
const { authenticate, optionalAuth } = require('../middleware/authMiddleware');
const { requireOwner, requireResourceOwnership } = require('../middleware/roleMiddleware');
const { validateRequest } = require('../middleware/validateMiddleware');
const {
    validateCreateCharger,
    validateUpdateCharger,
    validateToggleAvailability,
    validateNearbyQuery,
    validateListChargersQuery
} = require('../validators/chargerValidator');

const router = express.Router();

// Public / optional-auth discovery & live-location suggestion routes
router.get('/nearby', optionalAuth, validateRequest(validateNearbyQuery), getNearbyChargers);
router.get('/', optionalAuth, validateRequest(validateListChargersQuery), getAllChargers);

// Protected collection routes (declared before /:id)
router.get('/saved', authenticate, getSavedChargers);
router.get('/my', authenticate, requireOwner, getMyChargers);

// Public single-charger route
router.get('/:id', optionalAuth, getChargerById);

// Protected driver favorite routes
router.post('/:id/save', authenticate, saveCharger);
router.delete('/:id/save', authenticate, unsaveCharger);

// Protected host/owner CRUD routes
router.post('/', authenticate, requireOwner, validateRequest(validateCreateCharger), createCharger);

router.patch(
    '/:id',
    authenticate,
    requireOwner,
    requireResourceOwnership({ table: 'chargers', idParam: 'id', ownerColumn: 'owner_id' }),
    validateRequest(validateUpdateCharger),
    updateCharger
);

router.patch(
    '/:id/availability',
    authenticate,
    requireOwner,
    requireResourceOwnership({ table: 'chargers', idParam: 'id', ownerColumn: 'owner_id' }),
    validateRequest(validateToggleAvailability),
    toggleChargerAvailability
);

router.delete(
    '/:id',
    authenticate,
    requireOwner,
    requireResourceOwnership({ table: 'chargers', idParam: 'id', ownerColumn: 'owner_id' }),
    deleteCharger
);

module.exports = router;
