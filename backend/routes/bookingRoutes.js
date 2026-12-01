const express = require('express');

const router = express.Router();

const {
    createBooking,
    getAllBookings
} = require('../controllers/bookingController');

// POST /api/bookings
router.post('/', createBooking);

// GET /api/bookings
router.get('/', getAllBookings);

module.exports = router;