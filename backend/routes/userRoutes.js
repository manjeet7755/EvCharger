const express = require('express');
const {
    getProfile,
    updateProfile,
    updateHostMode,
    getMyVehicles,
    createVehicle,
    updateVehicle,
    setDefaultVehicle,
    deleteVehicle
} = require('../controllers/userController');
const { authenticate } = require('../middleware/authMiddleware');
const { requireResourceOwnership } = require('../middleware/roleMiddleware');
const { validateRequest } = require('../middleware/validateMiddleware');
const {
    validateUpdateProfile,
    validateHostMode,
    validateCreateVehicle,
    validateUpdateVehicle
} = require('../validators/userValidator');

const router = express.Router();

// All user profile and vehicle routes require authentication
router.use(authenticate);

// Profile routes
router.get('/profile', getProfile);
router.patch('/profile', validateRequest(validateUpdateProfile), updateProfile);
router.patch('/host-mode', validateRequest(validateHostMode), updateHostMode);

// Vehicle routes
router.get('/vehicles', getMyVehicles);
router.post('/vehicles', validateRequest(validateCreateVehicle), createVehicle);

router.patch(
    '/vehicles/:vehicleId',
    requireResourceOwnership({ table: 'vehicles', idParam: 'vehicleId', ownerColumn: 'user_id' }),
    validateRequest(validateUpdateVehicle),
    updateVehicle
);

router.patch(
    '/vehicles/:vehicleId/default',
    requireResourceOwnership({ table: 'vehicles', idParam: 'vehicleId', ownerColumn: 'user_id' }),
    setDefaultVehicle
);

router.delete(
    '/vehicles/:vehicleId',
    requireResourceOwnership({ table: 'vehicles', idParam: 'vehicleId', ownerColumn: 'user_id' }),
    deleteVehicle
);

module.exports = router;
