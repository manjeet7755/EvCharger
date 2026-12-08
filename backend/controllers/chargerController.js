const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, createHttpError } = require('../utils/responseHandler');
const { isValidUUID } = require('../middleware/validateMiddleware');
const {
    isValidLatitude,
    isValidLongitude,
    enrichCharger
} = require('../utils/geoUtils');
const { CHARGER_UPDATABLE_FIELDS } = require('../validators/chargerValidator');

const CHARGER_COLUMNS = [
    'id',
    'owner_id',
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
    'image_url',
    'total_ratings',
    'sum_ratings',
    'created_at',
    'updated_at'
].join(', ');

const resolveUserPreferences = async (req) => {
    const query = req.query || {};
    let preferredConnector =
        query.connector_type && query.connector_type !== 'any'
            ? query.connector_type.trim()
            : req.profile?.preferred_connector || null;

    const minPowerKw =
        query.min_power_kw !== undefined
            ? Number(query.min_power_kw)
            : req.profile?.min_charging_power !== null && req.profile?.min_charging_power !== undefined
                ? Number(req.profile.min_charging_power)
                : null;

    const maxPricePerKwh =
        query.max_price_per_kwh !== undefined
            ? Number(query.max_price_per_kwh)
            : req.profile?.max_price_per_kwh !== null && req.profile?.max_price_per_kwh !== undefined
                ? Number(req.profile.max_price_per_kwh)
                : null;

    // Fallback to user's default vehicle connector if no explicit filter/profile preference
    if (!preferredConnector && req.user && req.supabase) {
        const { data: defaultVehicle } = await req.supabase
            .from('vehicles')
            .select('connector_type')
            .eq('user_id', req.user.id)
            .order('is_default', { ascending: false })
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

        if (defaultVehicle?.connector_type) {
            preferredConnector = defaultVehicle.connector_type;
        }
    }

    return { preferredConnector, minPowerKw, maxPricePerKwh };
};

const sortChargers = (chargers, sortBy = 'recommended') => {
    const list = [...chargers];
    switch (sortBy) {
        case 'distance':
            return list.sort((a, b) => {
                const dA = a.distance_km ?? Number.POSITIVE_INFINITY;
                const dB = b.distance_km ?? Number.POSITIVE_INFINITY;
                return dA - dB;
            });
        case 'price_low':
            return list.sort((a, b) => Number(a.price_per_kwh) - Number(b.price_per_kwh));
        case 'power_high':
            return list.sort((a, b) => Number(b.power_kw) - Number(a.power_kw));
        case 'rating':
            return list.sort((a, b) => (b.average_rating || 0) - (a.average_rating || 0));
        case 'recommended':
        default:
            return list.sort((a, b) => {
                const sA = a.recommendation_score ?? 0;
                const sB = b.recommendation_score ?? 0;
                if (sB !== sA) return sB - sA;
                const dA = a.distance_km ?? Number.POSITIVE_INFINITY;
                const dB = b.distance_km ?? Number.POSITIVE_INFINITY;
                return dA - dB;
            });
    }
};

// GET /api/chargers
const getAllChargers = asyncHandler(async (req, res) => {
    const {
        search,
        city,
        connector_type,
        charging_type,
        min_power_kw,
        max_price_per_kwh,
        available_only,
        lat,
        lng,
        radius_km,
        sort_by = 'recommended'
    } = req.query;

    let dbQuery = req.supabase
        .from('chargers')
        .select(CHARGER_COLUMNS)
        .eq('is_active', true);

    if (city && city.trim()) {
        dbQuery = dbQuery.ilike('city', `%${city.trim()}%`);
    }
    if (connector_type && connector_type !== 'any') {
        dbQuery = dbQuery.ilike('connector_type', connector_type.trim());
    }
    if (charging_type && charging_type !== 'all') {
        dbQuery = dbQuery.ilike('charging_type', charging_type.trim());
    }
    if (min_power_kw !== undefined) {
        dbQuery = dbQuery.gte('power_kw', Number(min_power_kw));
    }
    if (max_price_per_kwh !== undefined) {
        dbQuery = dbQuery.lte('price_per_kwh', Number(max_price_per_kwh));
    }
    if (available_only === 'true') {
        dbQuery = dbQuery.eq('is_available', true);
    }

    const { data, error } = await dbQuery.order('created_at', { ascending: false });
    if (error) {
        throw error;
    }

    let chargers = data || [];

    if (search && search.trim()) {
        const q = search.trim().toLowerCase();
        chargers = chargers.filter(
            (ch) =>
                (ch.name && ch.name.toLowerCase().includes(q)) ||
                (ch.address && ch.address.toLowerCase().includes(q)) ||
                (ch.city && ch.city.toLowerCase().includes(q))
        );
    }

    const hasLocation = isValidLatitude(lat) && isValidLongitude(lng);
    const userLat = hasLocation ? Number(lat) : null;
    const userLng = hasLocation ? Number(lng) : null;
    const radiusKm = radius_km !== undefined ? Number(radius_km) : 50;
    const prefs = await resolveUserPreferences(req);

    chargers = chargers.map((ch) =>
        enrichCharger(ch, {
            userLat,
            userLng,
            radiusKm,
            ...prefs
        })
    );

    if (hasLocation && radius_km !== undefined) {
        chargers = chargers.filter(
            (ch) => ch.distance_km !== null && ch.distance_km <= radiusKm
        );
    }

    chargers = sortChargers(chargers, sort_by);

    return sendSuccess(res, {
        statusCode: 200,
        message: 'Chargers fetched successfully',
        data: {
            count: chargers.length,
            chargers
        }
    });
});

// GET /api/chargers/nearby?lat=...&lng=...
const getNearbyChargers = asyncHandler(async (req, res) => {
    const userLat = Number(req.query.lat);
    const userLng = Number(req.query.lng);
    const radiusKm = req.query.radius_km !== undefined ? Number(req.query.radius_km) : 25;
    const limit = req.query.limit !== undefined ? Number(req.query.limit) : 20;
    const sortBy = req.query.sort_by || 'recommended';
    const availableOnly = req.query.available_only === 'true';

    const prefs = await resolveUserPreferences(req);

    let dbQuery = req.supabase
        .from('chargers')
        .select(CHARGER_COLUMNS)
        .eq('is_active', true)
        .not('latitude', 'is', null)
        .not('longitude', 'is', null);

    if (availableOnly) {
        dbQuery = dbQuery.eq('is_available', true);
    }
    if (req.query.connector_type && req.query.connector_type !== 'any') {
        dbQuery = dbQuery.ilike('connector_type', req.query.connector_type.trim());
    }
    if (req.query.min_power_kw !== undefined) {
        dbQuery = dbQuery.gte('power_kw', Number(req.query.min_power_kw));
    }
    if (req.query.max_price_per_kwh !== undefined) {
        dbQuery = dbQuery.lte('price_per_kwh', Number(req.query.max_price_per_kwh));
    }

    const { data, error } = await dbQuery;
    if (error) {
        throw error;
    }

    let nearby = (data || [])
        .map((ch) =>
            enrichCharger(ch, {
                userLat,
                userLng,
                radiusKm,
                ...prefs
            })
        )
        .filter((ch) => ch.distance_km !== null && ch.distance_km <= radiusKm);

    nearby = sortChargers(nearby, sortBy).slice(0, limit);

    return sendSuccess(res, {
        statusCode: 200,
        message: 'Nearby suggested chargers fetched successfully',
        data: {
            user_location: {
                lat: userLat,
                lng: userLng,
                radius_km: radiusKm
            },
            preferences_applied: {
                preferred_connector: prefs.preferredConnector,
                min_power_kw: prefs.minPowerKw,
                max_price_per_kwh: prefs.maxPricePerKwh
            },
            count: nearby.length,
            top_suggestion: nearby[0] || null,
            chargers: nearby
        }
    });
});

// GET /api/chargers/my
const getMyChargers = asyncHandler(async (req, res) => {
    const { data: chargers, error } = await req.supabase
        .from('chargers')
        .select(CHARGER_COLUMNS)
        .eq('owner_id', req.user.id)
        .order('created_at', { ascending: false });

    if (error) {
        throw error;
    }

    const enriched = (chargers || []).map((ch) => enrichCharger(ch));

    return sendSuccess(res, {
        statusCode: 200,
        message: 'Owner chargers fetched successfully',
        data: {
            count: enriched.length,
            chargers: enriched
        }
    });
});

// GET /api/chargers/saved
const getSavedChargers = asyncHandler(async (req, res) => {
    const { data: savedRows, error } = await req.supabase
        .from('saved_chargers')
        .select(`id, created_at, charger:chargers (${CHARGER_COLUMNS})`)
        .eq('user_id', req.user.id)
        .order('created_at', { ascending: false });

    if (error) {
        throw error;
    }

    const chargers = (savedRows || [])
        .filter((row) => row.charger)
        .map((row) => ({
            saved_id: row.id,
            saved_at: row.created_at,
            ...enrichCharger(row.charger, { isSaved: true })
        }));

    return sendSuccess(res, {
        statusCode: 200,
        message: 'Saved chargers fetched successfully',
        data: {
            count: chargers.length,
            chargers
        }
    });
});

// GET /api/chargers/:id
const getChargerById = asyncHandler(async (req, res) => {
    const { id } = req.params;
    if (!isValidUUID(id)) {
        throw createHttpError(400, 'Invalid charger id format.');
    }

    const { data: charger, error } = await req.supabase
        .from('chargers')
        .select(CHARGER_COLUMNS)
        .eq('id', id)
        .maybeSingle();

    if (error) {
        throw error;
    }

    if (!charger) {
        throw createHttpError(404, 'Charging station not found');
    }

    let isSaved = false;
    if (req.user) {
        const { data: savedRow } = await req.supabase
            .from('saved_chargers')
            .select('id')
            .eq('user_id', req.user.id)
            .eq('charger_id', id)
            .maybeSingle();
        isSaved = Boolean(savedRow);
    }

    const { lat, lng } = req.query || {};
    const hasLocation = isValidLatitude(lat) && isValidLongitude(lng);

    const enriched = enrichCharger(charger, {
        userLat: hasLocation ? Number(lat) : null,
        userLng: hasLocation ? Number(lng) : null,
        isSaved
    });

    return sendSuccess(res, {
        statusCode: 200,
        message: 'Charger fetched successfully',
        data: { charger: enriched }
    });
});

// POST /api/chargers
const createCharger = asyncHandler(async (req, res) => {
    const {
        name,
        description,
        address,
        city,
        latitude,
        longitude,
        connector_type,
        charging_type,
        power_kw,
        price_per_kwh,
        operating_hours_start,
        operating_hours_end,
        is_available,
        image_url
    } = req.body;

    const payload = {
        owner_id: req.user.id,
        name: name.trim(),
        description: description ? description.trim() : null,
        address: address.trim(),
        city: city ? city.trim() : null,
        latitude: Number(latitude),
        longitude: Number(longitude),
        connector_type: connector_type.trim(),
        charging_type: charging_type.trim(),
        power_kw: Number(power_kw),
        price_per_kwh: Number(price_per_kwh),
        is_available: is_available !== undefined ? Boolean(is_available) : true,
        is_active: true,
        image_url: image_url ? image_url.trim() : null
    };

    if (operating_hours_start) {
        payload.operating_hours_start = operating_hours_start.trim();
    }
    if (operating_hours_end) {
        payload.operating_hours_end = operating_hours_end.trim();
    }

    const { data: charger, error } = await req.supabase
        .from('chargers')
        .insert([payload])
        .select(CHARGER_COLUMNS)
        .single();

    if (error) {
        throw error;
    }

    return sendSuccess(res, {
        statusCode: 201,
        message: 'Charger created successfully',
        data: { charger: enrichCharger(charger) }
    });
});

// PATCH /api/chargers/:id
const updateCharger = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const updates = { updated_at: new Date().toISOString() };

    for (const field of CHARGER_UPDATABLE_FIELDS) {
        if (!Object.prototype.hasOwnProperty.call(req.body, field)) {
            continue;
        }

        const value = req.body[field];
        if (['latitude', 'longitude', 'power_kw', 'price_per_kwh'].includes(field)) {
            updates[field] = value === null ? null : Number(value);
        } else if (['is_available', 'is_active'].includes(field)) {
            updates[field] = Boolean(value);
        } else {
            updates[field] = value === null ? null : String(value).trim();
        }
    }

    const { data: charger, error } = await req.supabase
        .from('chargers')
        .update(updates)
        .eq('id', id)
        .eq('owner_id', req.user.id)
        .select(CHARGER_COLUMNS)
        .single();

    if (error) {
        throw error;
    }

    return sendSuccess(res, {
        statusCode: 200,
        message: 'Charger updated successfully',
        data: { charger: enrichCharger(charger) }
    });
});

// PATCH /api/chargers/:id/availability
const toggleChargerAvailability = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { is_available } = req.body;

    const { data: charger, error } = await req.supabase
        .from('chargers')
        .update({
            is_available: Boolean(is_available),
            updated_at: new Date().toISOString()
        })
        .eq('id', id)
        .eq('owner_id', req.user.id)
        .select(CHARGER_COLUMNS)
        .single();

    if (error) {
        throw error;
    }

    return sendSuccess(res, {
        statusCode: 200,
        message: `Charger marked as ${charger.is_available ? 'available' : 'unavailable'}`,
        data: { charger: enrichCharger(charger) }
    });
});

// DELETE /api/chargers/:id
const deleteCharger = asyncHandler(async (req, res) => {
    const { id } = req.params;

    const { error } = await req.supabase
        .from('chargers')
        .delete()
        .eq('id', id)
        .eq('owner_id', req.user.id);

    if (error) {
        // Preserve booking/review integrity by deactivating when referenced
        if (error.code === '23503') {
            const { data: deactivated, error: deactivateError } = await req.supabase
                .from('chargers')
                .update({
                    is_active: false,
                    is_available: false,
                    updated_at: new Date().toISOString()
                })
                .eq('id', id)
                .eq('owner_id', req.user.id)
                .select(CHARGER_COLUMNS)
                .single();

            if (deactivateError) {
                throw deactivateError;
            }

            return sendSuccess(res, {
                statusCode: 200,
                message: 'Charger has existing bookings/reviews and was deactivated instead of permanently deleted',
                data: {
                    soft_deleted: true,
                    charger: enrichCharger(deactivated)
                }
            });
        }
        throw error;
    }

    return sendSuccess(res, {
        statusCode: 200,
        message: 'Charger deleted successfully',
        data: { soft_deleted: false }
    });
});

// POST /api/chargers/:id/save
const saveCharger = asyncHandler(async (req, res) => {
    const { id } = req.params;
    if (!isValidUUID(id)) {
        throw createHttpError(400, 'Invalid charger id format.');
    }

    const { data: chargerExists, error: lookupError } = await req.supabase
        .from('chargers')
        .select('id')
        .eq('id', id)
        .eq('is_active', true)
        .maybeSingle();

    if (lookupError) {
        throw lookupError;
    }
    if (!chargerExists) {
        throw createHttpError(404, 'Charging station not found');
    }

    const { data: existingSaved } = await req.supabase
        .from('saved_chargers')
        .select('id, charger_id, created_at')
        .eq('user_id', req.user.id)
        .eq('charger_id', id)
        .maybeSingle();

    if (existingSaved) {
        return sendSuccess(res, {
            statusCode: 200,
            message: 'Charger is already saved',
            data: { saved: existingSaved }
        });
    }

    const { data: saved, error } = await req.supabase
        .from('saved_chargers')
        .insert([{ user_id: req.user.id, charger_id: id }])
        .select('id, user_id, charger_id, created_at')
        .single();

    if (error) {
        throw error;
    }

    return sendSuccess(res, {
        statusCode: 201,
        message: 'Charger saved to favorites',
        data: { saved }
    });
});

// DELETE /api/chargers/:id/save
const unsaveCharger = asyncHandler(async (req, res) => {
    const { id } = req.params;
    if (!isValidUUID(id)) {
        throw createHttpError(400, 'Invalid charger id format.');
    }

    const { error } = await req.supabase
        .from('saved_chargers')
        .delete()
        .eq('user_id', req.user.id)
        .eq('charger_id', id);

    if (error) {
        throw error;
    }

    return sendSuccess(res, {
        statusCode: 200,
        message: 'Charger removed from favorites'
    });
});

module.exports = {
    getAllChargers,
    getNearbyChargers,
    getMyChargers,
    getSavedChargers,
    getChargerById,
    createCharger,
    updateCharger,
    toggleChargerAvailability,
    deleteCharger,
    saveCharger,
    unsaveCharger
};
