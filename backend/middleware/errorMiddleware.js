const mapDatabaseOrAuthError = (err) => {
    // Handle malformed JSON request bodies
    if (err instanceof SyntaxError && err.type === 'entity.parse.failed') {
        return {
            statusCode: 400,
            message: 'Invalid JSON request body'
        };
    }

    // PostgreSQL / PostgREST error codes from Supabase
    switch (err.code) {
        case '23505':
            return { statusCode: 409, message: 'A record with this value already exists' };
        case '23P01':
            return {
                statusCode: 409,
                message: err.message || 'Time slot overlaps with an existing reservation'
            };
        case '23503':
            return { statusCode: 400, message: 'Referenced record does not exist' };
        case '23514':
            return { statusCode: 400, message: 'Value violates database constraints' };
        case '22P02':
            return { statusCode: 400, message: 'Invalid identifier or input format' };
        case '42501':
            return { statusCode: 403, message: 'You do not have permission to perform this action' };
        case 'PGRST116':
            return { statusCode: 404, message: 'Requested resource was not found' };
        default:
            break;
    }

    const statusCode = err.statusCode || err.status || 500;
    const message =
        statusCode >= 500 && process.env.NODE_ENV === 'production'
            ? 'Internal Server Error'
            : err.message || 'Internal Server Error';

    return { statusCode, message };
};

const errorMiddleware = (err, req, res, next) => {
    if (res.headersSent) {
        return next(err);
    }

    console.error(`[Error] ${req.method} ${req.originalUrl}:`, err.message);

    const { statusCode, message } = mapDatabaseOrAuthError(err);

    const response = {
        success: false,
        message
    };

    if (Array.isArray(err.errors) && err.errors.length > 0) {
        response.errors = err.errors;
    }

    return res.status(statusCode).json(response);
};

module.exports = errorMiddleware;
