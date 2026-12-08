const { validateBodyFields } = require('../middleware/validateMiddleware');
const { isValidLatitude, isValidLongitude } = require('../utils/geoUtils');
const { ALLOWED_CONNECTOR_TYPES } = require('./userValidator');

const ALLOWED_CHARGING_TYPES = ['AC', 'DC', 'AC Standard', 'DC Fast', 'Ultra Fast'];
const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/;

const CHARGER_UPDATABLE_FIELDS = [
    'name',
    'description',
    'address',
    'city',
    'latitude',
    'longitude',
    'connector_type',
    'charging_type',
    'power_kw',
    'price_per_kwh',
    'operating_hours_start',
    'operating_hours_end',
    'is_available',
    'is_active',
    'image_url'
];

const RESTRICTED_CHARGER_FIELDS = [
    'id',
    'owner_id',
    'total_ratings',
    'sum_ratings',
    'created_at',
    'updated_at'
];

const NON_NULL_CHARGER_FIELDS = [
    'name',
    'address',
    'connector_type',
    'charging_type',
    'power_kw',
    'price_per_kwh'
];

const isValidHttpUrl = (value) => {
    try {
        const parsed = new URL(value);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
        return false;
    }
};

const validateCreateCharger = validateBodyFields({
    name: {
        required: true,
        type: 'string',
        minLength: 2,
        maxLength: 120
    },
    description: {
        required: false,
        type: 'string',
        maxLength: 1000
    },
    address: {
        required: true,
        type: 'string',
        minLength: 4,
        maxLength: 250
    },
    city: {
        required: false,
        type: 'string',
        minLength: 2,
        maxLength: 100
    },
    latitude: {
        required: true,
        type: 'number',
        min: -90,
        max: 90
    },
    longitude: {
        required: true,
        type: 'number',
        min: -180,
        max: 180
    },
    connector_type: {
        required: true,
        type: 'string',
        enum: ALLOWED_CONNECTOR_TYPES
    },
    charging_type: {
        required: true,
        type: 'string',
        enum: ALLOWED_CHARGING_TYPES
    },
    power_kw: {
        required: true,
        type: 'number',
        min: 1,
        max: 1000
    },
    price_per_kwh: {
        required: true,
        type: 'number',
        min: 0,
        max: 1000
    },
    operating_hours_start: {
        required: false,
        type: 'string',
        pattern: TIME_REGEX,
        patternMessage: 'operating_hours_start must be HH:MM or HH:MM:SS (24-hour)'
    },
    operating_hours_end: {
        required: false,
        type: 'string',
        pattern: TIME_REGEX,
        patternMessage: 'operating_hours_end must be HH:MM or HH:MM:SS (24-hour)'
    },
    is_available: {
        required: false,
        type: 'boolean'
    },
    image_url: {
        required: false,
        type: 'string',
        maxLength: 500,
        custom: (val) => (!isValidHttpUrl(val.trim()) ? 'image_url must be a valid http or https URL' : null)
    }
});

const validateUpdateChargerFields = validateBodyFields({
    name: { required: false, type: 'string', minLength: 2, maxLength: 120 },
    description: { required: false, type: 'string', maxLength: 1000 },
    address: { required: false, type: 'string', minLength: 4, maxLength: 250 },
    city: { required: false, type: 'string', minLength: 2, maxLength: 100 },
    latitude: { required: false, type: 'number', min: -90, max: 90 },
    longitude: { required: false, type: 'number', min: -180, max: 180 },
    connector_type: { required: false, type: 'string', enum: ALLOWED_CONNECTOR_TYPES },
    charging_type: { required: false, type: 'string', enum: ALLOWED_CHARGING_TYPES },
    power_kw: { required: false, type: 'number', min: 1, max: 1000 },
    price_per_kwh: { required: false, type: 'number', min: 0, max: 1000 },
    operating_hours_start: {
        required: false,
        type: 'string',
        pattern: TIME_REGEX,
        patternMessage: 'operating_hours_start must be HH:MM or HH:MM:SS (24-hour)'
    },
    operating_hours_end: {
        required: false,
        type: 'string',
        pattern: TIME_REGEX,
        patternMessage: 'operating_hours_end must be HH:MM or HH:MM:SS (24-hour)'
    },
    is_available: { required: false, type: 'boolean' },
    is_active: { required: false, type: 'boolean' },
    image_url: {
        required: false,
        type: 'string',
        maxLength: 500,
        custom: (val) => (!isValidHttpUrl(val.trim()) ? 'image_url must be a valid http or https URL' : null)
    }
});

const validateUpdateChargerGuard = (req) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const errors = [];

    for (const restricted of RESTRICTED_CHARGER_FIELDS) {
        if (Object.prototype.hasOwnProperty.call(body, restricted)) {
            errors.push({
                field: restricted,
                message: `${restricted} cannot be modified directly`
            });
        }
    }

    for (const field of NON_NULL_CHARGER_FIELDS) {
        if (
            Object.prototype.hasOwnProperty.call(body, field) &&
            (body[field] === null || (typeof body[field] === 'string' && body[field].trim() === ''))
        ) {
            errors.push({
                field,
                message: `${field} cannot be empty`
            });
        }
    }

    const hasUpdatable = CHARGER_UPDATABLE_FIELDS.some((f) =>
        Object.prototype.hasOwnProperty.call(body, f)
    );

    if (!hasUpdatable && errors.length === 0) {
        errors.push({
            field: 'body',
            message: `At least one updatable field is required: ${CHARGER_UPDATABLE_FIELDS.join(', ')}`
        });
    }

    return errors;
};

const validateToggleAvailability = validateBodyFields({
    is_available: {
        required: true,
        type: 'boolean',
        requiredMessage: 'is_available (boolean) is required'
    }
});

const validateNearbyQuery = (req) => {
    const { lat, lng, radius_km, min_power_kw, max_price_per_kwh, limit, sort_by } = req.query || {};
    const errors = [];

    if (!isValidLatitude(lat)) {
        errors.push({ field: 'lat', message: 'Valid lat query parameter (-90 to 90) is required' });
    }
    if (!isValidLongitude(lng)) {
        errors.push({ field: 'lng', message: 'Valid lng query parameter (-180 to 180) is required' });
    }

    if (radius_km !== undefined) {
        const r = Number(radius_km);
        if (!Number.isFinite(r) || r <= 0 || r > 500) {
            errors.push({ field: 'radius_km', message: 'radius_km must be between 0.1 and 500' });
        }
    }

    if (min_power_kw !== undefined) {
        const p = Number(min_power_kw);
        if (!Number.isFinite(p) || p < 0) {
            errors.push({ field: 'min_power_kw', message: 'min_power_kw must be a non-negative number' });
        }
    }

    if (max_price_per_kwh !== undefined) {
        const pr = Number(max_price_per_kwh);
        if (!Number.isFinite(pr) || pr < 0) {
            errors.push({ field: 'max_price_per_kwh', message: 'max_price_per_kwh must be a non-negative number' });
        }
    }

    if (limit !== undefined) {
        const l = Number(limit);
        if (!Number.isInteger(l) || l < 1 || l > 100) {
            errors.push({ field: 'limit', message: 'limit must be an integer between 1 and 100' });
        }
    }

    if (sort_by !== undefined && !['recommended', 'distance', 'price_low', 'power_high', 'rating'].includes(sort_by)) {
        errors.push({
            field: 'sort_by',
            message: 'sort_by must be one of: recommended, distance, price_low, power_high, rating'
        });
    }

    return errors;
};

const validateListChargersQuery = (req) => {
    const { lat, lng, radius_km, min_power_kw, max_price_per_kwh, sort_by } = req.query || {};
    const errors = [];

    if ((lat !== undefined && lng === undefined) || (lng !== undefined && lat === undefined)) {
        errors.push({ field: 'lat', message: 'Both lat and lng must be provided together' });
    } else if (lat !== undefined && lng !== undefined) {
        if (!isValidLatitude(lat)) errors.push({ field: 'lat', message: 'lat must be between -90 and 90' });
        if (!isValidLongitude(lng)) errors.push({ field: 'lng', message: 'lng must be between -180 and 180' });
    }

    if (radius_km !== undefined) {
        const r = Number(radius_km);
        if (!Number.isFinite(r) || r <= 0 || r > 500) {
            errors.push({ field: 'radius_km', message: 'radius_km must be between 0.1 and 500' });
        }
    }

    if (min_power_kw !== undefined) {
        const p = Number(min_power_kw);
        if (!Number.isFinite(p) || p < 0) {
            errors.push({ field: 'min_power_kw', message: 'min_power_kw must be a non-negative number' });
        }
    }

    if (max_price_per_kwh !== undefined) {
        const pr = Number(max_price_per_kwh);
        if (!Number.isFinite(pr) || pr < 0) {
            errors.push({ field: 'max_price_per_kwh', message: 'max_price_per_kwh must be a non-negative number' });
        }
    }

    if (sort_by !== undefined && !['recommended', 'distance', 'price_low', 'power_high', 'rating'].includes(sort_by)) {
        errors.push({
            field: 'sort_by',
            message: 'sort_by must be one of: recommended, distance, price_low, power_high, rating'
        });
    }

    return errors;
};

module.exports = {
    ALLOWED_CHARGING_TYPES,
    CHARGER_UPDATABLE_FIELDS,
    validateCreateCharger,
    validateUpdateCharger: [validateUpdateChargerGuard, validateUpdateChargerFields],
    validateToggleAvailability,
    validateNearbyQuery,
    validateListChargersQuery
};
