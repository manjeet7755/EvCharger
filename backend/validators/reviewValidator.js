const { validateBodyFields } = require('../middleware/validateMiddleware');

const validateRatingField = (val) => {
    const num = Number(val);
    if (!Number.isInteger(num) || num < 1 || num > 5) {
        return 'rating must be an integer between 1 and 5';
    }
    return null;
};

const validateCreateReviewFields = validateBodyFields({
    charger_id: {
        required: true,
        type: 'string',
        isUUID: true
    },
    booking_id: {
        required: false,
        type: 'string',
        isUUID: true
    },
    rating: {
        required: true,
        type: 'number',
        min: 1,
        max: 5,
        custom: validateRatingField
    },
    comment: {
        required: false,
        type: 'string',
        maxLength: 1000
    }
});

const validateCreateReviewGuard = (req) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const errors = [];

    for (const restricted of ['id', 'user_id', 'created_at']) {
        if (Object.prototype.hasOwnProperty.call(body, restricted)) {
            errors.push({
                field: restricted,
                message: `${restricted} cannot be set by client`
            });
        }
    }

    return errors;
};

const validateUpdateReviewFields = validateBodyFields({
    rating: {
        required: false,
        type: 'number',
        min: 1,
        max: 5,
        custom: validateRatingField
    },
    comment: {
        required: false,
        type: 'string',
        maxLength: 1000
    }
});

const validateUpdateReviewGuard = (req) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const errors = [];

    for (const restricted of ['id', 'user_id', 'charger_id', 'booking_id', 'created_at']) {
        if (Object.prototype.hasOwnProperty.call(body, restricted)) {
            errors.push({
                field: restricted,
                message: `${restricted} cannot be modified`
            });
        }
    }

    const hasUpdatable =
        Object.prototype.hasOwnProperty.call(body, 'rating') ||
        Object.prototype.hasOwnProperty.call(body, 'comment');

    if (!hasUpdatable && errors.length === 0) {
        errors.push({
            field: 'body',
            message: 'At least one of rating or comment is required'
        });
    }

    if (Object.prototype.hasOwnProperty.call(body, 'rating') && body.rating === null) {
        errors.push({
            field: 'rating',
            message: 'rating cannot be null'
        });
    }

    return errors;
};

const validateListReviewsQuery = (req) => {
    const { limit, offset, rating } = req.query || {};
    const errors = [];

    if (rating !== undefined) {
        const r = Number(rating);
        if (!Number.isInteger(r) || r < 1 || r > 5) {
            errors.push({ field: 'rating', message: 'rating filter must be an integer between 1 and 5' });
        }
    }

    if (limit !== undefined) {
        const l = Number(limit);
        if (!Number.isInteger(l) || l < 1 || l > 100) {
            errors.push({ field: 'limit', message: 'limit must be an integer between 1 and 100' });
        }
    }

    if (offset !== undefined) {
        const o = Number(offset);
        if (!Number.isInteger(o) || o < 0) {
            errors.push({ field: 'offset', message: 'offset must be a non-negative integer' });
        }
    }

    return errors;
};

module.exports = {
    validateCreateReview: [validateCreateReviewGuard, validateCreateReviewFields],
    validateUpdateReview: [validateUpdateReviewGuard, validateUpdateReviewFields],
    validateListReviewsQuery
};
