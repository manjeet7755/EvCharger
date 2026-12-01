const express = require('express');

const router = express.Router();

const {
    getAllChargers,
    getChargerById
} = require('../controllers/chargerController');

// GET /api/chargers
router.get('/', getAllChargers);

// GET /api/chargers/:id
router.get('/:id', getChargerById);

module.exports = router;