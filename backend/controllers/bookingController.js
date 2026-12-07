const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, createHttpError } = require('../utils/responseHandler');
const { isValidUUID } = require('../middleware/validateMiddleware');
const {
    parseTimeToMinutes,
    formatMinutesToTime,
    normalizeTimeWithSeconds
} = require('../validators/bookingValidator');

const BOOKING_SELECT = `
    id,
    user_id,
    charger_id,
    vehicle_id,
    booking_date,
    start_time,
    end_time,
    duration_minutes,
    estimated_kwh,
    amount,
    status,
    payment_status,
    notes,
    created_at,
    updated_at,
    charger:chargers (
        id,
        owner_id,
        name,
        address,
        city,
        connector_type,
        charging_type,
        power_kw,
        price_per_kwh,
        image_url
    ),
    vehicle:vehicles (
        id,
        brand,
        model,
        connector_type,
        registration_number
    )
`;

const HOST_ALLOWED_TRANSITIONS = {
    pending: ['confirmed', 'cancelled'],
    confirmed: ['completed', 'cancelled'],
    completed: [],
    cancelled: []
};

const mapRpcBookingError = (error) => {
    if (!error) return null;

    if (error.code === '23P01' || /overlap/i.test(error.message || '')) {
        return createHttpError(409, error.message || 'This time slot overlaps with an existing reservation.');
    }
    if (error.code === 'P0002' || /not found/i.test(error.message || '')) {
        return createHttpError(404, error.message || 'Requested charger or vehicle was not found.');
    }
    if (error.code === '22023' || error.code === '23514' || error.code === 'P0001') {
        return createHttpError(400, error.message || 'Invalid booking request.');
    }
    if (error.code === '42501') {
        return createHttpError(403, error.message || 'You are not authorized to perform this booking action.');
    }
    if (error.code === '42883') {
        return createHttpError(
            500,
            'Booking database RPC functions are not installed yet. Run the Bookings SQL setup in Supabase SQL Editor.'
        );
    }
    return error;
};

// GET /api/bookings/availability?charger_id=...&booking_date=YYYY-MM-DD
const getChargerAvailability = asyncHandler(async (req, res) => {
    const { charger_id, booking_date } = req.query;

    const { data: charger, error: chargerError } = await req.supabase
        .from('chargers')
        .select('id, name, is_active, is_available, operating_hours_start, operating_hours_end')
        .eq('id', charger_id)
        .maybeSingle();

    if (chargerError) {
        throw chargerError;
    }

    if (!charger || !charger.is_active) {
        throw createHttpError(404, 'Charging station not found');
    }

    const { data: bookedSlots, error: rpcError } = await req.supabase.rpc(
        'get_charger_booked_slots',
        {
            p_charger_id: charger_id,
            p_booking_date: booking_date.trim()
        }
    );

    if (rpcError) {
        throw mapRpcBookingError(rpcError);
    }

    return sendSuccess(res, {
        statusCode: 200,
        message: 'Charger slot availability fetched successfully',
        data: {
            charger_id: charger.id,
            charger_name: charger.name,
            booking_date: booking_date.trim(),
            is_available: charger.is_available,
            operating_hours_start: charger.operating_hours_start,
            operating_hours_end: charger.operating_hours_end,
            booked_slots: bookedSlots || []
        }
    });
});

// POST /api/bookings
const createBooking = asyncHandler(async (req, res) => {
    const {
        charger_id,
        vehicle_id,
        booking_date,
        start_time,
        end_time,
        duration_minutes,
        notes
    } = req.body;

    const resolvedStartTime = normalizeTimeWithSeconds(start_time);
    const resolvedEndTime =
        end_time !== undefined && end_time !== null && String(end_time).trim() !== ''
            ? normalizeTimeWithSeconds(end_time)
            : formatMinutesToTime(parseTimeToMinutes(start_time) + Number(duration_minutes));

    const { data: createdRows, error: rpcError } = await req.supabase.rpc(
        'create_booking_atomic',
        {
            p_charger_id: charger_id.trim(),
            p_vehicle_id: vehicle_id ? vehicle_id.trim() : null,
            p_booking_date: booking_date.trim(),
            p_start_time: resolvedStartTime,
            p_end_time: resolvedEndTime,
            p_notes: notes ? notes.trim() : null
        }
    );

    if (rpcError) {
        throw mapRpcBookingError(rpcError);
    }

    const createdBooking = Array.isArray(createdRows) ? createdRows[0] : createdRows;

    if (!createdBooking?.id) {
        throw createHttpError(500, 'Booking creation did not return a booking record');
    }

    const { data: fullBooking, error: fetchError } = await req.supabase
        .from('bookings')
        .select(BOOKING_SELECT)
        .eq('id', createdBooking.id)
        .single();

    if (fetchError) {
        throw fetchError;
    }

    return sendSuccess(res, {
        statusCode: 201,
        message: 'Booking created successfully',
        data: { booking: fullBooking }
    });
});

// GET /api/bookings & GET /api/bookings/my
const getMyBookings = asyncHandler(async (req, res) => {
    const { status } = req.query;

    let query = req.supabase
        .from('bookings')
        .select(BOOKING_SELECT)
        .eq('user_id', req.user.id);

    if (status) {
        query = query.eq('status', status);
    }

    const { data: bookings, error } = await query
        .order('booking_date', { ascending: false })
        .order('start_time', { ascending: false });

    if (error) {
        throw error;
    }

    return sendSuccess(res, {
        statusCode: 200,
        message: 'Bookings fetched successfully',
        data: {
            count: bookings.length,
            bookings
        }
    });
});

// GET /api/bookings/host
const getHostBookings = asyncHandler(async (req, res) => {
    const { status, charger_id } = req.query;

    const { data: ownedChargers, error: chargersError } = await req.supabase
        .from('chargers')
        .select('id')
        .eq('owner_id', req.user.id);

    if (chargersError) {
        throw chargersError;
    }

    const ownedIds = (ownedChargers || []).map((c) => c.id);
    if (ownedIds.length === 0) {
        return sendSuccess(res, {
            statusCode: 200,
            message: 'Host bookings fetched successfully',
            data: { count: 0, bookings: [] }
        });
    }

    let targetIds = ownedIds;
    if (charger_id) {
        if (!ownedIds.includes(charger_id)) {
            throw createHttpError(403, 'Forbidden. You do not own the requested charger.');
        }
        targetIds = [charger_id];
    }

    let query = req.supabase
        .from('bookings')
        .select(BOOKING_SELECT)
        .in('charger_id', targetIds);

    if (status) {
        query = query.eq('status', status);
    }

    const { data: bookings, error } = await query
        .order('booking_date', { ascending: false })
        .order('start_time', { ascending: false });

    if (error) {
        throw error;
    }

    return sendSuccess(res, {
        statusCode: 200,
        message: 'Host bookings fetched successfully',
        data: {
            count: bookings.length,
            bookings
        }
    });
});

// GET /api/bookings/:id
const getBookingById = asyncHandler(async (req, res) => {
    const { id } = req.params;
    if (!isValidUUID(id)) {
        throw createHttpError(400, 'Invalid booking id format.');
    }

    const { data: booking, error } = await req.supabase
        .from('bookings')
        .select(BOOKING_SELECT)
        .eq('id', id)
        .maybeSingle();

    if (error) {
        throw error;
    }

    if (!booking) {
        throw createHttpError(404, 'Booking not found');
    }

    const isDriver = booking.user_id === req.user.id;
    const isHost = booking.charger?.owner_id === req.user.id;
    const isAdmin = req.user.role === 'admin';

    if (!isDriver && !isHost && !isAdmin) {
        throw createHttpError(403, 'Forbidden. You do not have access to this booking.');
    }

    return sendSuccess(res, {
        statusCode: 200,
        message: 'Booking fetched successfully',
        data: { booking }
    });
});

// PATCH /api/bookings/:id/cancel
const cancelBooking = asyncHandler(async (req, res) => {
    const { id } = req.params;
    if (!isValidUUID(id)) {
        throw createHttpError(400, 'Invalid booking id format.');
    }

    const { data: existing, error: fetchError } = await req.supabase
        .from('bookings')
        .select('id, user_id, status, notes, charger:chargers ( owner_id )')
        .eq('id', id)
        .maybeSingle();

    if (fetchError) {
        throw fetchError;
    }

    if (!existing) {
        throw createHttpError(404, 'Booking not found');
    }

    const isDriver = existing.user_id === req.user.id;
    const isHost = existing.charger?.owner_id === req.user.id;
    const isAdmin = req.user.role === 'admin';

    if (!isDriver && !isHost && !isAdmin) {
        throw createHttpError(403, 'Forbidden. You are not authorized to cancel this booking.');
    }

    if (!['pending', 'confirmed'].includes(existing.status)) {
        throw createHttpError(
            409,
            `Cannot cancel a booking that is already ${existing.status}`
        );
    }

    const reason = req.body?.reason ? req.body.reason.trim() : null;
    const updatedNotes = reason
        ? existing.notes
            ? `${existing.notes} | Cancelled: ${reason}`
            : `Cancelled: ${reason}`
        : existing.notes;

    const { data: updated, error: updateError } = await req.supabase
        .from('bookings')
        .update({
            status: 'cancelled',
            notes: updatedNotes,
            updated_at: new Date().toISOString()
        })
        .eq('id', id)
        .select(BOOKING_SELECT)
        .single();

    if (updateError) {
        throw updateError;
    }

    return sendSuccess(res, {
        statusCode: 200,
        message: 'Booking cancelled successfully',
        data: { booking: updated }
    });
});

// PATCH /api/bookings/:id/status (Host / Owner only)
const updateHostBookingStatus = asyncHandler(async (req, res) => {
    const { id } = req.params;
    if (!isValidUUID(id)) {
        throw createHttpError(400, 'Invalid booking id format.');
    }

    const { status: nextStatus, notes } = req.body;

    const { data: existing, error: fetchError } = await req.supabase
        .from('bookings')
        .select('id, status, notes, charger:chargers ( owner_id )')
        .eq('id', id)
        .maybeSingle();

    if (fetchError) {
        throw fetchError;
    }

    if (!existing) {
        throw createHttpError(404, 'Booking not found');
    }

    if (existing.charger?.owner_id !== req.user.id && req.user.role !== 'admin') {
        throw createHttpError(403, 'Forbidden. Only the charger host can update booking status.');
    }

    const allowedNext = HOST_ALLOWED_TRANSITIONS[existing.status] || [];
    if (!allowedNext.includes(nextStatus)) {
        throw createHttpError(
            409,
            `Invalid status transition from '${existing.status}' to '${nextStatus}'`
        );
    }

    const updatePayload = {
        status: nextStatus,
        updated_at: new Date().toISOString()
    };

    if (notes !== undefined) {
        updatePayload.notes = notes ? notes.trim() : null;
    }

    const { data: updated, error: updateError } = await req.supabase
        .from('bookings')
        .update(updatePayload)
        .eq('id', id)
        .select(BOOKING_SELECT)
        .single();

    if (updateError) {
        throw updateError;
    }

    return sendSuccess(res, {
        statusCode: 200,
        message: `Booking marked as ${nextStatus}`,
        data: { booking: updated }
    });
});

module.exports = {
    getChargerAvailability,
    createBooking,
    getMyBookings,
    getHostBookings,
    getBookingById,
    cancelBooking,
    updateHostBookingStatus
};
