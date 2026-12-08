const supabase = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const { createHttpError } = require('../utils/responseHandler');

const PROFILE_COLUMNS = [
    'id',
    'full_name',
    'phone',
    'location',
    'avatar_url',
    'is_verified',
    'is_owner',
    'preferred_connector',
    'min_charging_power',
    'max_price_per_kwh',
    'wallet_balance',
    'ev_points',
    'created_at',
    'updated_at'
].join(', ');

const extractBearerToken = (authHeader) => {
    if (!authHeader || typeof authHeader !== 'string') {
        return null;
    }

    const parts = authHeader.trim().split(/\s+/);
    if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer') {
        return null;
    }

    return parts[1] || null;
};

const buildUserContext = async (token) => {
    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data?.user) {
        return null;
    }

    const authUser = data.user;
    const userClient = supabase.createUserClient(token);

    const { data: profile, error: profileError } = await userClient
        .from('profiles')
        .select(PROFILE_COLUMNS)
        .eq('id', authUser.id)
        .maybeSingle();

    if (profileError) {
        throw profileError;
    }

    // Only trust server-managed app_metadata for admin role; derive owner from DB profile
    const appRole = authUser.app_metadata?.role;
    const role = appRole === 'admin'
        ? 'admin'
        : profile?.is_owner
            ? 'owner'
            : 'driver';

    return {
        userClient,
        profile: profile || null,
        user: {
            id: authUser.id,
            email: authUser.email,
            emailVerified: Boolean(authUser.email_confirmed_at),
            role,
            isOwner: Boolean(profile?.is_owner),
            isVerified: Boolean(profile?.is_verified),
            accessToken: token
        }
    };
};

/**
 * Require a valid Supabase Auth JWT in `Authorization: Bearer <token>`.
 * Attaches `req.user`, `req.profile`, and RLS-scoped `req.supabase`.
 */
const authenticate = asyncHandler(async (req, res, next) => {
    const token = extractBearerToken(req.headers.authorization);

    if (!token) {
        throw createHttpError(401, 'Authentication required. Provide a Bearer token.');
    }

    const context = await buildUserContext(token);

    if (!context) {
        throw createHttpError(401, 'Invalid or expired authentication token.');
    }

    req.user = context.user;
    req.profile = context.profile;
    req.supabase = context.userClient;

    next();
});

/**
 * Attach `req.user` and `req.supabase` when a valid Bearer token is present,
 * but allow anonymous requests to proceed cleanly when no token is supplied.
 */
const optionalAuth = asyncHandler(async (req, res, next) => {
    const token = extractBearerToken(req.headers.authorization);

    if (!token) {
        req.user = null;
        req.profile = null;
        req.supabase = supabase;
        return next();
    }

    const context = await buildUserContext(token);

    if (context) {
        req.user = context.user;
        req.profile = context.profile;
        req.supabase = context.userClient;
    } else {
        req.user = null;
        req.profile = null;
        req.supabase = supabase;
    }

    next();
});

module.exports = {
    authenticate,
    optionalAuth,
    extractBearerToken,
    PROFILE_COLUMNS
};
