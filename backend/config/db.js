const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    throw new Error('Supabase URL or key is missing in backend .env');
}

const serverClientOptions = {
    auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false
    }
};

// Shared stateless anon client (safe for public queries and JWT verification)
const supabase = createClient(supabaseUrl, supabaseKey, serverClientOptions);

/**
 * Create a per-request Supabase client scoped to the caller's JWT.
 * All database queries run under the user's PostgreSQL RLS context.
 */
const createUserClient = (accessToken) => {
    if (!accessToken || typeof accessToken !== 'string') {
        throw new Error('Access token is required to create a user-scoped Supabase client');
    }

    return createClient(supabaseUrl, supabaseKey, {
        ...serverClientOptions,
        global: {
            headers: {
                Authorization: `Bearer ${accessToken}`
            }
        }
    });
};

/**
 * Create an isolated stateless Supabase client for auth flows (signUp, signIn, refresh)
 * so per-request auth calls never mutate the shared client state.
 */
const createAuthClient = () => {
    return createClient(supabaseUrl, supabaseKey, serverClientOptions);
};

supabase.createUserClient = createUserClient;
supabase.createAuthClient = createAuthClient;

module.exports = supabase;
