const express = require('express');
const {
    getChargerAvailability,
    createBooking,
    getMyBookings,
    getHostBookings,
    getBookingById,
    cancelBooking,
    updateHostBookingStatus
} = require('../controllers/bookingController');
const { authenticate, optionalAuth } = require('../middleware/authMiddleware');
const { requireOwner } = require('../middleware/roleMiddleware');
const { validateRequest } = require('../middleware/validateMiddleware');
const {
    validateCreateBooking,
    validateAvailabilityQuery,
    validateListBookingsQuery,
    validateHostStatusUpdate,
    validateCancelBooking
} = require('../validators/bookingValidator');

const router = express.Router();

// Public / optional-auth slot availability check (returns time windows only, no PII)
router.get('/availability', optionalAuth, validateRequest(validateAvailabilityQuery), getChargerAvailability);

// Protected collection routes (declared before /:id)
router.get('/my', authenticate, validateRequest(validateListBookingsQuery), getMyBookings);
router.get('/host', authenticate, requireOwner, validateRequest(validateListBookingsQuery), getHostBookings);

// Protected driver booking endpoints
router.post('/', authenticate, validateRequest(validateCreateBooking), createBooking);
router.get('/', authenticate, validateRequest(validateListBookingsQuery), getMyBookings);

// Protected single booking & lifecycle endpoints
router.get('/:id', authenticate, getBookingById);
router.patch('/:id/cancel', authenticate, validateRequest(validateCancelBooking), cancelBooking);
router.patch(
    '/:id/status',
    authenticate,
    requireOwner,
    validateRequest(validateHostStatusUpdate),
    updateHostBookingStatus
);

module.exports = router;
