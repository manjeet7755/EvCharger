const { validateBodyFields, isValidUUID } = require('../middleware/validateMiddleware');

const ALLOWED_BOOKING_STATUSES = ['pending', 'confirmed', 'completed', 'cancelled'];
const ALLOWED_PAYMENT_STATUSES = ['pending', 'successful', 'failed', 'refunded'];

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/;

const parseTimeToMinutes = (timeStr) => {
    if (typeof timeStr !== 'string' || !TIME_REGEX.test(timeStr.trim())) {
        return null;
    }
    const [hh, mm] = timeStr.trim().split(':').map(Number);
    return hh * 60 + mm;
};

const formatMinutesToTime = (totalMinutes) => {
    const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
    const mm = String(totalMinutes % 60).padStart(2, '0');
    return `${hh}:${mm}:00`;
};

const normalizeTimeWithSeconds = (timeStr) => {
    const trimmed = timeStr.trim();
    return trimmed.length === 5 ? `${trimmed}:00` : trimmed;
};

const isValidCalendarDate = (dateStr) => {
    if (typeof dateStr !== 'string' || !DATE_REGEX.test(dateStr.trim())) {
        return false;
    }
    const [y, m, d] = dateStr.trim().split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return (
        dt.getUTCFullYear() === y &&
        dt.getUTCMonth() === m - 1 &&
        dt.getUTCDate() === d
    );
};

const validateCreateBookingFields = validateBodyFields({
    charger_id: {
        required: true,
        type: 'string',
        isUUID: true
    },
    vehicle_id: {
        required: false,
        type: 'string',
        isUUID: true
    },
    booking_date: {
        required: true,
        type: 'string',
        custom: (val) => {
            if (!isValidCalendarDate(val)) {
                return 'booking_date must be a valid YYYY-MM-DD date';
            }
            const today = new Date().toISOString().split('T')[0];
            if (val.trim() < today) {
                return 'booking_date cannot be in the past';
            }
            return null;
        }
    },
    start_time: {
        required: true,
        type: 'string',
        pattern: TIME_REGEX,
        patternMessage: 'start_time must be HH:MM or HH:MM:SS (24-hour)'
    },
    end_time: {
        required: false,
        type: 'string',
        pattern: TIME_REGEX,
        patternMessage: 'end_time must be HH:MM or HH:MM:SS (24-hour)'
    },
    duration_minutes: {
        required: false,
        type: 'number',
        min: 15,
        max: 720,
        custom: (val) =>
            !Number.isInteger(Number(val))
                ? 'duration_minutes must be an integer between 15 and 720'
                : null
    },
    notes: {
        required: false,
        type: 'string',
        maxLength: 500
    }
});

const validateCreateBookingLogic = (req) => {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const errors = [];

    for (const restricted of ['id', 'user_id', 'amount', 'status', 'payment_status', 'estimated_kwh']) {
        if (Object.prototype.hasOwnProperty.call(body, restricted)) {
            errors.push({
                field: restricted,
                message: `${restricted} is server-computed and cannot be set by client`
            });
        }
    }

    const startMins = parseTimeToMinutes(body.start_time);
    const hasEndTime = body.end_time !== undefined && body.end_time !== null && String(body.end_time).trim() !== '';
    const hasDuration = body.duration_minutes !== undefined && body.duration_minutes !== null && body.duration_minutes !== '';

    if (!hasEndTime && !hasDuration) {
        errors.push({
            field: 'end_time',
            message: 'Either end_time or duration_minutes is required'
        });
        return errors;
    }

    if (startMins !== null && hasEndTime) {
        const endMins = parseTimeToMinutes(body.end_time);
        if (endMins !== null) {
            if (endMins <= startMins) {
                errors.push({
                    field: 'end_time',
                    message: 'end_time must be after start_time on the same booking_date'
                });
            } else {
                const diff = endMins - startMins;
                if (diff < 15 || diff > 720) {
                    errors.push({
                        field: 'end_time',
                        message: 'Booking duration must be between 15 minutes and 12 hours'
                    });
                }
            }
        }
    }

    if (startMins !== null && !hasEndTime && hasDuration) {
        const dur = Number(body.duration_minutes);
        if (Number.isInteger(dur) && dur >= 15 && dur <= 720 && startMins + dur >= 24 * 60) {
            errors.push({
                field: 'duration_minutes',
                message: 'Booking slot cannot cross midnight; choose an earlier start_time or shorter duration'
            });
        }
    }

    return errors;
};

const validateAvailabilityQuery = (req) => {
    const { charger_id, booking_date } = req.query || {};
    const errors = [];

    if (!isValidUUID(charger_id)) {
        errors.push({ field: 'charger_id', message: 'Valid charger_id UUID is required' });
    }
    if (!isValidCalendarDate(booking_date)) {
        errors.push({ field: 'booking_date', message: 'booking_date must be a valid YYYY-MM-DD date' });
    }

    return errors;
};

const validateListBookingsQuery = (req) => {
    const { status, charger_id } = req.query || {};
    const errors = [];

    if (status !== undefined && !ALLOWED_BOOKING_STATUSES.includes(status)) {
        errors.push({
            field: 'status',
            message: `status must be one of: ${ALLOWED_BOOKING_STATUSES.join(', ')}`
        });
    }

    if (charger_id !== undefined && !isValidUUID(charger_id)) {
        errors.push({ field: 'charger_id', message: 'charger_id must be a valid UUID' });
    }

    return errors;
};

const validateHostStatusUpdate = validateBodyFields({
    status: {
        required: true,
        type: 'string',
        enum: ['confirmed', 'completed', 'cancelled']
    },
    notes: {
        required: false,
        type: 'string',
        maxLength: 500
    }
});

const validateCancelBooking = validateBodyFields({
    reason: {
        required: false,
        type: 'string',
        maxLength: 300
    }
});

module.exports = {
    ALLOWED_BOOKING_STATUSES,
    ALLOWED_PAYMENT_STATUSES,
    parseTimeToMinutes,
    formatMinutesToTime,
    normalizeTimeWithSeconds,
    validateCreateBooking: [validateCreateBookingFields, validateCreateBookingLogic],
    validateAvailabilityQuery,
    validateListBookingsQuery,
    validateHostStatusUpdate,
    validateCancelBooking
};
