const { validateBodyFields, isValidUUID } = require('../middleware/validateMiddleware');

const ALLOWED_TOPUP_METHODS = ['upi', 'card', 'netbanking'];
const ALLOWED_TX_TYPES = ['credit', 'debit'];
const ALLOWED_TX_CATEGORIES = [
    'top_up',
    'booking_payment',
    'refund',
    'earning',
    'reward',
    'ev_points'
];
const ALLOWED_PAYMENT_STATUSES = ['pending', 'successful', 'failed', 'refunded'];

const validateTopUp = validateBodyFields({
    amount: {
        required: true,
        type: 'number',
        min: 10,
        max: 50000
    },
    payment_method: {
        required: false,
        type: 'string',
        enum: ALLOWED_TOPUP_METHODS
    },
    idempotency_key: {
        required: false,
        type: 'string',
        minLength: 8,
        maxLength: 100
    }
});

const validatePayBooking = validateBodyFields({
    booking_id: {
        required: true,
        type: 'string',
        isUUID: true
    },
    payment_method: {
        required: false,
        type: 'string',
        enum: ['wallet']
    }
});

const validateRefundBooking = validateBodyFields({
    booking_id: {
        required: true,
        type: 'string',
        isUUID: true
    },
    reason: {
        required: false,
        type: 'string',
        maxLength: 300
    }
});

const validateRedeemPoints = validateBodyFields({
    points: {
        required: true,
        type: 'number',
        min: 100,
        max: 100000,
        custom: (val) => {
            const num = Number(val);
            if (!Number.isInteger(num) || num % 100 !== 0) {
                return 'points must be a whole multiple of 100 (minimum 100)';
            }
            return null;
        }
    }
});

const validateListTransactionsQuery = (req) => {
    const { type, category, limit, offset } = req.query || {};
    const errors = [];

    if (type !== undefined && !ALLOWED_TX_TYPES.includes(type)) {
        errors.push({ field: 'type', message: `type must be one of: ${ALLOWED_TX_TYPES.join(', ')}` });
    }

    if (category !== undefined && !ALLOWED_TX_CATEGORIES.includes(category)) {
        errors.push({
            field: 'category',
            message: `category must be one of: ${ALLOWED_TX_CATEGORIES.join(', ')}`
        });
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

const validateListPaymentsQuery = (req) => {
    const { status, booking_id, limit, offset } = req.query || {};
    const errors = [];

    if (status !== undefined && !ALLOWED_PAYMENT_STATUSES.includes(status)) {
        errors.push({
            field: 'status',
            message: `status must be one of: ${ALLOWED_PAYMENT_STATUSES.join(', ')}`
        });
    }

    if (booking_id !== undefined && !isValidUUID(booking_id)) {
        errors.push({ field: 'booking_id', message: 'booking_id must be a valid UUID' });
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
    ALLOWED_TOPUP_METHODS,
    ALLOWED_TX_TYPES,
    ALLOWED_TX_CATEGORIES,
    ALLOWED_PAYMENT_STATUSES,
    validateTopUp,
    validatePayBooking,
    validateRefundBooking,
    validateRedeemPoints,
    validateListTransactionsQuery,
    validateListPaymentsQuery
};
