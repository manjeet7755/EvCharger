const { validateBodyFields } = require('../middleware/validateMiddleware');

const ALLOWED_CONNECTOR_TYPES = [
    'CCS2',
    'Type 2',
    'CHAdeMO',
    'GB/T',
    'NACS',
    'Type 1',
    'Wall Socket'
];

const PROFILE_UPDATABLE_FIELDS = [
    'full_name',
    'phone',
    'location',
    'avatar_url',
    'preferred_connector',
    'min_charging_power',
    'max_price_per_kwh'
];

const RESTRICTED_PROFILE_FIELDS = [
    'id',
    'wallet_balance',
    'ev_points',
    'is_verified',
    'is_owner',
    'created_at',
    'updated_at'
];

const VEHICLE_UPDATABLE_FIELDS = [
    'brand',
    'model',
    'battery_capacity_kwh',
    'connector_type',
    'registration_number',
    'is_default'
];

const isValidHttpUrl = (value) => {
    try {
        const parsed = new URL(value);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
        return false;
    }
};

const validateUpdateProfileFields = validateBodyFields({
    full_name: {
        required: false,
        type: 'string',
        minLength: 2,
        maxLength: 120
    },
    phone: {
        required: false,
        type: 'string',
        pattern: /^[+\d\s()-]{7,20}$/,
        patternMessage: 'phone must be a valid phone number (7-20 digits/symbols)'
    },
    location: {
        required: false,
        type: 'string',
        minLength: 2,
        maxLength: 200
    },
    avatar_url: {
        required: false,
        type: 'string',
        maxLength: 500,
        custom: (val) => (!isValidHttpUrl(val.trim()) ? 'avatar_url must be a valid http or https URL' : null)
    },
    preferred_connector: {
        required: false,
        type: 'string',
        enum: ALLOWED_CONNECTOR_TYPES
    },
    min_charging_power: {
        required: false,
        type: 'number',
        min: 1,
        max: 1000,
        custom: (val) => (!Number.isInteger(Number(val)) ? 'min_charging_power must be a whole integer (kW)' : null)
    },
    max_price_per_kwh: {
        required: false,
        type: 'number',
        min: 0,
        max: 1000
    }
});

const validateUpdateProfileGuard = (req) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const errors = [];

    for (const restricted of RESTRICTED_PROFILE_FIELDS) {
        if (Object.prototype.hasOwnProperty.call(body, restricted)) {
            errors.push({
                field: restricted,
                message: `${restricted} cannot be modified via profile update`
            });
        }
    }

    const hasUpdatableField = PROFILE_UPDATABLE_FIELDS.some((field) =>
        Object.prototype.hasOwnProperty.call(body, field)
    );

    if (!hasUpdatableField && errors.length === 0) {
        errors.push({
            field: 'body',
            message: `At least one updatable field is required: ${PROFILE_UPDATABLE_FIELDS.join(', ')}`
        });
    }

    return errors;
};

const validateHostMode = validateBodyFields({
    is_owner: {
        required: true,
        type: 'boolean',
        requiredMessage: 'is_owner (boolean) is required'
    }
});

const validateCreateVehicle = validateBodyFields({
    brand: {
        required: true,
        type: 'string',
        minLength: 1,
        maxLength: 60
    },
    model: {
        required: true,
        type: 'string',
        minLength: 1,
        maxLength: 80
    },
    battery_capacity_kwh: {
        required: false,
        type: 'number',
        min: 1,
        max: 500
    },
    connector_type: {
        required: false,
        type: 'string',
        enum: ALLOWED_CONNECTOR_TYPES
    },
    registration_number: {
        required: false,
        type: 'string',
        minLength: 3,
        maxLength: 30,
        pattern: /^[A-Za-z0-9\s-]{3,30}$/,
        patternMessage: 'registration_number may contain only letters, digits, spaces, and hyphens'
    },
    is_default: {
        required: false,
        type: 'boolean'
    }
});

const validateUpdateVehicleFields = validateBodyFields({
    brand: {
        required: false,
        type: 'string',
        minLength: 1,
        maxLength: 60
    },
    model: {
        required: false,
        type: 'string',
        minLength: 1,
        maxLength: 80
    },
    battery_capacity_kwh: {
        required: false,
        type: 'number',
        min: 1,
        max: 500
    },
    connector_type: {
        required: false,
        type: 'string',
        enum: ALLOWED_CONNECTOR_TYPES
    },
    registration_number: {
        required: false,
        type: 'string',
        minLength: 3,
        maxLength: 30,
        pattern: /^[A-Za-z0-9\s-]{3,30}$/,
        patternMessage: 'registration_number may contain only letters, digits, spaces, and hyphens'
    },
    is_default: {
        required: false,
        type: 'boolean'
    }
});

const validateUpdateVehicleGuard = (req) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const errors = [];

    if (Object.prototype.hasOwnProperty.call(body, 'id') || Object.prototype.hasOwnProperty.call(body, 'user_id')) {
        errors.push({
            field: 'user_id',
            message: 'Vehicle ownership and ID cannot be modified'
        });
    }

    for (const nonNullField of ['brand', 'model']) {
        if (
            Object.prototype.hasOwnProperty.call(body, nonNullField) &&
            (body[nonNullField] === null ||
                (typeof body[nonNullField] === 'string' && body[nonNullField].trim() === ''))
        ) {
            errors.push({
                field: nonNullField,
                message: `${nonNullField} cannot be empty`
            });
        }
    }

    const hasUpdatableField = VEHICLE_UPDATABLE_FIELDS.some((field) =>
        Object.prototype.hasOwnProperty.call(body, field)
    );

    if (!hasUpdatableField && errors.length === 0) {
        errors.push({
            field: 'body',
            message: `At least one updatable field is required: ${VEHICLE_UPDATABLE_FIELDS.join(', ')}`
        });
    }

    return errors;
};

module.exports = {
    ALLOWED_CONNECTOR_TYPES,
    PROFILE_UPDATABLE_FIELDS,
    VEHICLE_UPDATABLE_FIELDS,
    validateUpdateProfile: [validateUpdateProfileGuard, validateUpdateProfileFields],
    validateHostMode,
    validateCreateVehicle,
    validateUpdateVehicle: [validateUpdateVehicleGuard, validateUpdateVehicleFields]
};
