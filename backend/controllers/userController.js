const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, createHttpError } = require('../utils/responseHandler');
const { PROFILE_COLUMNS } = require('../middleware/authMiddleware');
const {
    PROFILE_UPDATABLE_FIELDS,
    VEHICLE_UPDATABLE_FIELDS
} = require('../validators/userValidator');

const VEHICLE_COLUMNS = [
    'id',
    'user_id',
    'brand',
    'model',
    'battery_capacity_kwh',
    'connector_type',
    'registration_number',
    'is_default',
    'created_at'
].join(', ');

const sanitizeNullableString = (val) => {
    if (val === null) return null;
    return typeof val === 'string' ? val.trim() : val;
};

const clearUserDefaultVehicles = async (supabaseClient, userId, excludeVehicleId = null) => {
    let query = supabaseClient
        .from('vehicles')
        .update({ is_default: false })
        .eq('user_id', userId)
        .eq('is_default', true);

    if (excludeVehicleId) {
        query = query.neq('id', excludeVehicleId);
    }

    const { error } = await query;
    if (error) {
        throw error;
    }
};

// GET /api/users/profile
const getProfile = asyncHandler(async (req, res) => {
    const { data: profile, error } = await req.supabase
        .from('profiles')
        .select(PROFILE_COLUMNS)
        .eq('id', req.user.id)
        .maybeSingle();

    if (error) {
        throw error;
    }

    if (!profile) {
        throw createHttpError(404, 'User profile not found');
    }

    return sendSuccess(res, {
        statusCode: 200,
        message: 'Profile fetched successfully',
        data: { profile }
    });
});

// PATCH /api/users/profile
const updateProfile = asyncHandler(async (req, res) => {
    const updates = { updated_at: new Date().toISOString() };

    for (const field of PROFILE_UPDATABLE_FIELDS) {
        if (!Object.prototype.hasOwnProperty.call(req.body, field)) {
            continue;
        }

        const value = req.body[field];
        if (field === 'min_charging_power' || field === 'max_price_per_kwh') {
            updates[field] = value === null ? null : Number(value);
        } else {
            updates[field] = sanitizeNullableString(value);
        }
    }

    const { data: profile, error } = await req.supabase
        .from('profiles')
        .update(updates)
        .eq('id', req.user.id)
        .select(PROFILE_COLUMNS)
        .maybeSingle();

    if (error) {
        throw error;
    }

    if (!profile) {
        throw createHttpError(404, 'User profile not found');
    }

    return sendSuccess(res, {
        statusCode: 200,
        message: 'Profile updated successfully',
        data: { profile }
    });
});

// PATCH /api/users/host-mode
const updateHostMode = asyncHandler(async (req, res) => {
    const { is_owner } = req.body;

    const { data: profile, error } = await req.supabase
        .from('profiles')
        .update({
            is_owner,
            updated_at: new Date().toISOString()
        })
        .eq('id', req.user.id)
        .select(PROFILE_COLUMNS)
        .maybeSingle();

    if (error) {
        throw error;
    }

    if (!profile) {
        throw createHttpError(404, 'User profile not found');
    }

    return sendSuccess(res, {
        statusCode: 200,
        message: is_owner
            ? 'Host mode enabled successfully'
            : 'Host mode disabled successfully',
        data: { profile }
    });
});

// GET /api/users/vehicles
const getMyVehicles = asyncHandler(async (req, res) => {
    const { data: vehicles, error } = await req.supabase
        .from('vehicles')
        .select(VEHICLE_COLUMNS)
        .eq('user_id', req.user.id)
        .order('is_default', { ascending: false })
        .order('created_at', { ascending: false });

    if (error) {
        throw error;
    }

    return sendSuccess(res, {
        statusCode: 200,
        message: 'Vehicles fetched successfully',
        data: {
            count: vehicles.length,
            vehicles
        }
    });
});

// POST /api/users/vehicles
const createVehicle = asyncHandler(async (req, res) => {
    const {
        brand,
        model,
        battery_capacity_kwh,
        connector_type,
        registration_number,
        is_default
    } = req.body;

    // Check existing vehicles to make the first vehicle default automatically
    const { count: existingCount, error: countError } = await req.supabase
        .from('vehicles')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', req.user.id);

    if (countError) {
        throw countError;
    }

    const shouldBeDefault = Boolean(is_default) || existingCount === 0;

    if (shouldBeDefault && existingCount > 0) {
        await clearUserDefaultVehicles(req.supabase, req.user.id);
    }

    const payload = {
        user_id: req.user.id,
        brand: brand.trim(),
        model: model.trim(),
        battery_capacity_kwh:
            battery_capacity_kwh !== undefined && battery_capacity_kwh !== null
                ? Number(battery_capacity_kwh)
                : null,
        connector_type: connector_type ? connector_type.trim() : null,
        registration_number: registration_number
            ? registration_number.trim().toUpperCase()
            : null,
        is_default: shouldBeDefault
    };

    const { data: vehicle, error } = await req.supabase
        .from('vehicles')
        .insert([payload])
        .select(VEHICLE_COLUMNS)
        .single();

    if (error) {
        throw error;
    }

    return sendSuccess(res, {
        statusCode: 201,
        message: 'Vehicle added successfully',
        data: { vehicle }
    });
});

// PATCH /api/users/vehicles/:vehicleId
const updateVehicle = asyncHandler(async (req, res) => {
    const { vehicleId } = req.params;
    const updates = {};

    for (const field of VEHICLE_UPDATABLE_FIELDS) {
        if (!Object.prototype.hasOwnProperty.call(req.body, field)) {
            continue;
        }

        const value = req.body[field];
        if (field === 'battery_capacity_kwh') {
            updates[field] = value === null ? null : Number(value);
        } else if (field === 'registration_number') {
            updates[field] = value === null ? null : value.trim().toUpperCase();
        } else if (field === 'is_default') {
            updates[field] = Boolean(value);
        } else {
            updates[field] = sanitizeNullableString(value);
        }
    }

    if (updates.is_default === true) {
        await clearUserDefaultVehicles(req.supabase, req.user.id, vehicleId);
    }

    const { data: vehicle, error } = await req.supabase
        .from('vehicles')
        .update(updates)
        .eq('id', vehicleId)
        .eq('user_id', req.user.id)
        .select(VEHICLE_COLUMNS)
        .single();

    if (error) {
        throw error;
    }

    return sendSuccess(res, {
        statusCode: 200,
        message: 'Vehicle updated successfully',
        data: { vehicle }
    });
});

// PATCH /api/users/vehicles/:vehicleId/default
const setDefaultVehicle = asyncHandler(async (req, res) => {
    const { vehicleId } = req.params;

    await clearUserDefaultVehicles(req.supabase, req.user.id, vehicleId);

    const { data: vehicle, error } = await req.supabase
        .from('vehicles')
        .update({ is_default: true })
        .eq('id', vehicleId)
        .eq('user_id', req.user.id)
        .select(VEHICLE_COLUMNS)
        .single();

    if (error) {
        throw error;
    }

    return sendSuccess(res, {
        statusCode: 200,
        message: 'Default vehicle updated successfully',
        data: { vehicle }
    });
});

// DELETE /api/users/vehicles/:vehicleId
const deleteVehicle = asyncHandler(async (req, res) => {
    const { vehicleId } = req.params;
    const wasDefault = Boolean(req.resource?.is_default);

    const { error: deleteError } = await req.supabase
        .from('vehicles')
        .delete()
        .eq('id', vehicleId)
        .eq('user_id', req.user.id);

    if (deleteError) {
        if (deleteError.code === '23503') {
            throw createHttpError(
                409,
                'Cannot delete this vehicle because it is linked to existing bookings.'
            );
        }
        throw deleteError;
    }

    // Promote the newest remaining vehicle to default if the deleted one was default
    if (wasDefault) {
        const { data: remaining, error: nextError } = await req.supabase
            .from('vehicles')
            .select('id')
            .eq('user_id', req.user.id)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

        if (!nextError && remaining) {
            await req.supabase
                .from('vehicles')
                .update({ is_default: true })
                .eq('id', remaining.id)
                .eq('user_id', req.user.id);
        }
    }

    return sendSuccess(res, {
        statusCode: 200,
        message: 'Vehicle deleted successfully'
    });
});

module.exports = {
    getProfile,
    updateProfile,
    updateHostMode,
    getMyVehicles,
    createVehicle,
    updateVehicle,
    setDefaultVehicle,
    deleteVehicle
};
