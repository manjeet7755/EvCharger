/**
 * Standardized API response and HTTP error helpers.
 */

const sendSuccess = (res, { statusCode = 200, message = 'Success', data = null, meta = null } = {}) => {
    const payload = {
        success: true,
        message
    };

    if (data !== null && data !== undefined) {
        payload.data = data;
    }

    if (meta !== null && meta !== undefined) {
        payload.meta = meta;
    }

    return res.status(statusCode).json(payload);
};

const sendError = (res, { statusCode = 500, message = 'Internal Server Error', errors = null } = {}) => {
    const payload = {
        success: false,
        message
    };

    if (errors !== null && errors !== undefined) {
        payload.errors = errors;
    }

    return res.status(statusCode).json(payload);
};

const createHttpError = (statusCode, message, errors = null) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    error.status = statusCode;
    if (errors) {
        error.errors = errors;
    }
    return error;
};

module.exports = {
    sendSuccess,
    sendError,
    createHttpError
};
