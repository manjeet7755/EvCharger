const { sendError } = require('../utils/responseHandler');

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const isValidUUID = (value) => typeof value === 'string' && UUID_REGEX.test(value.trim());

const isValidEmail = (value) => typeof value === 'string' && EMAIL_REGEX.test(value.trim());

const isNonEmptyString = (value, minLength = 1, maxLength = 500) => {
    if (typeof value !== 'string') return false;
    const trimmed = value.trim();
    return trimmed.length >= minLength && trimmed.length <= maxLength;
};

/**
 * Declarative body-field validator factory.
 * Rules map fieldName -> { required, type, minLength, maxLength, isEmail, isUUID, enum, min, max, custom }
 */
const validateBodyFields = (rules) => {
    return (req) => {
        const errors = [];
        const body = req.body && typeof req.body === 'object' ? req.body : {};

        for (const [field, rule] of Object.entries(rules)) {
            const value = body[field];
            const isMissing = value === undefined || value === null || (typeof value === 'string' && value.trim() === '');

            if (isMissing) {
                if (rule.required) {
                    errors.push({
                        field,
                        message: rule.requiredMessage || `${field} is required`
                    });
                }
                continue;
            }

            if (rule.type === 'string' && typeof value !== 'string') {
                errors.push({ field, message: `${field} must be a string` });
                continue;
            }

            if (rule.type === 'number') {
                const num = Number(value);
                if (!Number.isFinite(num)) {
                    errors.push({ field, message: `${field} must be a valid number` });
                    continue;
                }
                if (rule.min !== undefined && num < rule.min) {
                    errors.push({ field, message: `${field} must be at least ${rule.min}` });
                }
                if (rule.max !== undefined && num > rule.max) {
                    errors.push({ field, message: `${field} must be at most ${rule.max}` });
                }
            }

            if (rule.type === 'boolean' && typeof value !== 'boolean') {
                errors.push({ field, message: `${field} must be a boolean` });
                continue;
            }

            if (typeof value === 'string') {
                const trimmed = value.trim();
                if (rule.minLength !== undefined && trimmed.length < rule.minLength) {
                    errors.push({
                        field,
                        message: `${field} must be at least ${rule.minLength} characters`
                    });
                }
                if (rule.maxLength !== undefined && trimmed.length > rule.maxLength) {
                    errors.push({
                        field,
                        message: `${field} must be at most ${rule.maxLength} characters`
                    });
                }
                if (rule.isEmail && !isValidEmail(trimmed)) {
                    errors.push({ field, message: `${field} must be a valid email address` });
                }
                if (rule.isUUID && !isValidUUID(trimmed)) {
                    errors.push({ field, message: `${field} must be a valid UUID` });
                }
                if (rule.pattern && !rule.pattern.test(trimmed)) {
                    errors.push({
                        field,
                        message: rule.patternMessage || `${field} format is invalid`
                    });
                }
            }

            if (Array.isArray(rule.enum) && !rule.enum.includes(value)) {
                errors.push({
                    field,
                    message: `${field} must be one of: ${rule.enum.join(', ')}`
                });
            }

            if (typeof rule.custom === 'function') {
                const customError = rule.custom(value, body);
                if (customError) {
                    errors.push({ field, message: customError });
                }
            }
        }

        return errors;
    };
};

/**
 * Express middleware that executes a validator function (or array of validators)
 * and responds with HTTP 400 when validation fails.
 */
const validateRequest = (validators) => {
    const validatorList = Array.isArray(validators) ? validators : [validators];

    return (req, res, next) => {
        const errors = [];

        for (const validator of validatorList) {
            if (typeof validator === 'function') {
                const result = validator(req);
                if (Array.isArray(result) && result.length > 0) {
                    errors.push(...result);
                }
            }
        }

        if (errors.length > 0) {
            return sendError(res, {
                statusCode: 400,
                message: 'Validation failed',
                errors
            });
        }

        return next();
    };
};

module.exports = {
    validateRequest,
    validateBodyFields,
    isValidUUID,
    isValidEmail,
    isNonEmptyString
};
