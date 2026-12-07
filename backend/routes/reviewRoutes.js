const express = require('express');
const {
    getChargerReviews,
    getMyReviews,
    createReview,
    updateReview,
    deleteReview
} = require('../controllers/reviewController');
const { authenticate, optionalAuth } = require('../middleware/authMiddleware');
const { requireResourceOwnership } = require('../middleware/roleMiddleware');
const { validateRequest } = require('../middleware/validateMiddleware');
const {
    validateCreateReview,
    validateUpdateReview,
    validateListReviewsQuery
} = require('../validators/reviewValidator');

const router = express.Router();

// Public / optional-auth charger review listing
router.get('/charger/:chargerId', optionalAuth, validateRequest(validateListReviewsQuery), getChargerReviews);

// Protected driver review endpoints
router.get('/my', authenticate, validateRequest(validateListReviewsQuery), getMyReviews);
router.post('/', authenticate, validateRequest(validateCreateReview), createReview);

router.patch(
    '/:id',
    authenticate,
    requireResourceOwnership({ table: 'reviews', idParam: 'id', ownerColumn: 'user_id' }),
    validateRequest(validateUpdateReview),
    updateReview
);

router.delete(
    '/:id',
    authenticate,
    requireResourceOwnership({ table: 'reviews', idParam: 'id', ownerColumn: 'user_id' }),
    deleteReview
);

module.exports = router;
