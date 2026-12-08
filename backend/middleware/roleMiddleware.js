const asyncHandler = require('../utils/asyncHandler');
const { createHttpError } = require('../utils/responseHandler');
const { isValidUUID } = require('./validateMiddleware');

/**
 * Restrict route access to specific user roles (e.g., 'driver', 'owner', 'admin').
 */
const requireRole = (...allowedRoles) => {
    return (req, res, next) => {
        if (!req.user) {
            return next(createHttpError(401, 'Authentication required.'));
        }

        if (!allowedRoles.includes(req.user.role)) {
            return next(
                createHttpError(403, 'Forbidden. You do not have permission to access this resource.')
            );
        }

        return next();
    };
};

/**
 * Require the authenticated user to be an active charger host/owner (or admin).
 */
const requireOwner = (req, res, next) => {
    if (!req.user) {
        return next(createHttpError(401, 'Authentication required.'));
    }

    if (!req.user.isOwner && req.user.role !== 'admin') {
        return next(
            createHttpError(403, 'Host/owner account is required to perform this action.')
        );
    }

    return next();
};

/**
 * Require the authenticated user's email address to be confirmed in Supabase Auth.
 */
const requireVerifiedEmail = (req, res, next) => {
    if (!req.user) {
        return next(createHttpError(401, 'Authentication required.'));
    }

    if (!req.user.emailVerified) {
        return next(
            createHttpError(403, 'Please verify your email address before performing this action.')
        );
    }

    return next();
};

/**
 * Generic ownership check middleware for UUID-keyed Supabase tables.
 * Verifies the target row exists and belongs to `req.user.id` (unless admin).
 * Attaches the fetched row to `req.resource`.
 */
const requireResourceOwnership = ({
    table,
    idParam = 'id',
    ownerColumn = 'user_id',
    selectColumns = '*'
}) => {
    return asyncHandler(async (req, res, next) => {
        if (!req.user || !req.supabase) {
            throw createHttpError(401, 'Authentication required.');
        }

        const resourceId = req.params[idParam];
        if (!isValidUUID(resourceId)) {
            throw createHttpError(400, `Invalid ${idParam} format.`);
        }

        const columns = selectColumns.includes(ownerColumn) || selectColumns === '*'
            ? selectColumns
            : `${selectColumns}, ${ownerColumn}`;

        const { data: resource, error } = await req.supabase
            .from(table)
            .select(columns)
            .eq('id', resourceId)
            .maybeSingle();

        if (error) {
            throw error;
        }

        if (!resource) {
            throw createHttpError(404, 'Requested resource was not found.');
        }

        if (resource[ownerColumn] !== req.user.id && req.user.role !== 'admin') {
            throw createHttpError(403, 'Forbidden. You do not own this resource.');
        }

        req.resource = resource;
        next();
    });
};

module.exports = {
    requireRole,
    requireOwner,
    requireVerifiedEmail,
    requireResourceOwnership
};
