const supabase = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, createHttpError } = require('../utils/responseHandler');
const { PROFILE_COLUMNS } = require('../middleware/authMiddleware');

const formatSession = (session) => {
    if (!session) return null;
    return {
        access_token: session.access_token,
        refresh_token: session.refresh_token,
        expires_in: session.expires_in,
        expires_at: session.expires_at,
        token_type: session.token_type
    };
};

const formatAuthUser = (authUser, profile = null) => {
    const appRole = authUser.app_metadata?.role;
    const role = appRole === 'admin'
        ? 'admin'
        : profile?.is_owner
            ? 'owner'
            : 'driver';

    return {
        id: authUser.id,
        email: authUser.email,
        emailVerified: Boolean(authUser.email_confirmed_at),
        role,
        isOwner: Boolean(profile?.is_owner),
        isVerified: Boolean(profile?.is_verified)
    };
};

const ensureProfileExists = async (userClient, authUser, overrides = {}) => {
    const { data: existing, error: selectError } = await userClient
        .from('profiles')
        .select(PROFILE_COLUMNS)
        .eq('id', authUser.id)
        .maybeSingle();

    if (selectError) {
        throw selectError;
    }

    if (existing) {
        return existing;
    }

    const fullName =
        overrides.full_name ||
        authUser.user_metadata?.full_name ||
        authUser.email?.split('@')[0] ||
        null;

    // Only write safe onboarding fields; financial/verification columns keep DB defaults
    const insertPayload = {
        id: authUser.id,
        full_name: fullName
    };

    if (overrides.phone) {
        insertPayload.phone = overrides.phone;
    }

    const { data: created, error: insertError } = await userClient
        .from('profiles')
        .insert([insertPayload])
        .select(PROFILE_COLUMNS)
        .single();

    if (insertError) {
        throw insertError;
    }

    return created;
};

const callSupabaseAuthRest = async (path, { method = 'POST', accessToken, body } = {}) => {
    const url = `${process.env.SUPABASE_URL}/auth/v1${path}`;
    const headers = {
        apikey: process.env.SUPABASE_ANON_KEY,
        'Content-Type': 'application/json'
    };

    if (accessToken) {
        headers.Authorization = `Bearer ${accessToken}`;
    }

    const response = await fetch(url, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined
    });

    const text = await response.text();
    let parsed = null;
    if (text) {
        try {
            parsed = JSON.parse(text);
        } catch {
            parsed = { message: text };
        }
    }

    if (!response.ok) {
        const message =
            parsed?.msg ||
            parsed?.error_description ||
            parsed?.message ||
            'Supabase Auth request failed';
        throw createHttpError(response.status, message);
    }

    return parsed;
};

// POST /api/auth/register
const register = asyncHandler(async (req, res) => {
    const { email, password, full_name, firstName, lastName, phone } = req.body;
    const normalizedEmail = email.trim().toLowerCase();
    const resolvedFullName =
        (full_name && full_name.trim()) ||
        [firstName, lastName].filter(Boolean).join(' ').trim() ||
        null;

    const authClient = supabase.createAuthClient();
    const { data, error } = await authClient.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
            data: {
                full_name: resolvedFullName
            }
        }
    });

    if (error) {
        const status = error.status === 422 || /already registered/i.test(error.message) ? 409 : error.status || 400;
        throw createHttpError(status, error.message);
    }

    if (!data?.user) {
        throw createHttpError(500, 'Unable to register user');
    }

    let profile = null;
    if (data.session?.access_token) {
        const userClient = supabase.createUserClient(data.session.access_token);
        profile = await ensureProfileExists(userClient, data.user, {
            full_name: resolvedFullName,
            phone: phone ? phone.trim() : null
        });
    }

    return sendSuccess(res, {
        statusCode: 201,
        message: data.session
            ? 'Account registered successfully'
            : 'Account registered. Please check your email to confirm your account.',
        data: {
            user: formatAuthUser(data.user, profile),
            profile,
            session: formatSession(data.session),
            requiresEmailVerification: !data.session
        }
    });
});

// POST /api/auth/login
const login = asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    const authClient = supabase.createAuthClient();
    const { data, error } = await authClient.auth.signInWithPassword({
        email: normalizedEmail,
        password
    });

    if (error || !data?.session || !data?.user) {
        throw createHttpError(401, error?.message || 'Invalid email or password');
    }

    const userClient = supabase.createUserClient(data.session.access_token);
    const profile = await ensureProfileExists(userClient, data.user);

    return sendSuccess(res, {
        statusCode: 200,
        message: 'Login successful',
        data: {
            user: formatAuthUser(data.user, profile),
            profile,
            session: formatSession(data.session)
        }
    });
});

// POST /api/auth/refresh
const refreshToken = asyncHandler(async (req, res) => {
    const { refresh_token } = req.body;

    const authClient = supabase.createAuthClient();
    const { data, error } = await authClient.auth.refreshSession({ refresh_token });

    if (error || !data?.session || !data?.user) {
        throw createHttpError(401, error?.message || 'Invalid or expired refresh token');
    }

    const userClient = supabase.createUserClient(data.session.access_token);
    const profile = await ensureProfileExists(userClient, data.user);

    return sendSuccess(res, {
        statusCode: 200,
        message: 'Session refreshed successfully',
        data: {
            user: formatAuthUser(data.user, profile),
            profile,
            session: formatSession(data.session)
        }
    });
});

// POST /api/auth/logout
const logout = asyncHandler(async (req, res) => {
    await callSupabaseAuthRest('/logout?scope=local', {
        method: 'POST',
        accessToken: req.user.accessToken
    });

    return sendSuccess(res, {
        statusCode: 200,
        message: 'Logged out successfully'
    });
});

// GET /api/auth/me
const getMe = asyncHandler(async (req, res) => {
    let profile = req.profile;

    if (!profile) {
        const { data: authData, error: authError } = await supabase.auth.getUser(req.user.accessToken);
        if (authError || !authData?.user) {
            throw createHttpError(401, 'Invalid or expired authentication token');
        }
        profile = await ensureProfileExists(req.supabase, authData.user);
    }

    return sendSuccess(res, {
        statusCode: 200,
        message: 'Authenticated user fetched successfully',
        data: {
            user: {
                id: req.user.id,
                email: req.user.email,
                emailVerified: req.user.emailVerified,
                role: req.user.role === 'admin' ? 'admin' : profile?.is_owner ? 'owner' : 'driver',
                isOwner: Boolean(profile?.is_owner),
                isVerified: Boolean(profile?.is_verified)
            },
            profile
        }
    });
});

// POST /api/auth/forgot-password
const forgotPassword = asyncHandler(async (req, res) => {
    const { email } = req.body;
    const normalizedEmail = email.trim().toLowerCase();
    const frontendBase = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');

    const authClient = supabase.createAuthClient();
    const { error } = await authClient.auth.resetPasswordForEmail(normalizedEmail, {
        redirectTo: `${frontendBase}/reset-password`
    });

    if (error && error.status === 429) {
        throw createHttpError(429, 'Too many password reset requests. Please try again later.');
    }

    return sendSuccess(res, {
        statusCode: 200,
        message: 'If an account with that email exists, a password reset link has been sent.'
    });
});

// PATCH /api/auth/password
const updatePassword = asyncHandler(async (req, res) => {
    const { password } = req.body;

    await callSupabaseAuthRest('/user', {
        method: 'PUT',
        accessToken: req.user.accessToken,
        body: { password }
    });

    return sendSuccess(res, {
        statusCode: 200,
        message: 'Password updated successfully'
    });
});

module.exports = {
    register,
    login,
    refreshToken,
    logout,
    getMe,
    forgotPassword,
    updatePassword
};
