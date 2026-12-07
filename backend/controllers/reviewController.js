const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, createHttpError } = require('../utils/responseHandler');
const { isValidUUID } = require('../middleware/validateMiddleware');
const { computeAverageRating } = require('../utils/geoUtils');

// GET /api/reviews/charger/:chargerId
const getChargerReviews = asyncHandler(async (req, res) => {
    const { chargerId } = req.params;
    if (!isValidUUID(chargerId)) {
        throw createHttpError(400, 'Invalid chargerId format.');
    }

    const limit = req.query.limit !== undefined ? Number(req.query.limit) : 20;
    const offset = req.query.offset !== undefined ? Number(req.query.offset) : 0;
    const ratingFilter = req.query.rating !== undefined ? Number(req.query.rating) : null;

    const { data: charger, error: chargerError } = await req.supabase
        .from('chargers')
        .select('id, name, total_ratings, sum_ratings, is_active')
        .eq('id', chargerId)
        .maybeSingle();

    if (chargerError) {
        throw chargerError;
    }

    if (!charger || !charger.is_active) {
        throw createHttpError(404, 'Charging station not found');
    }

    let query = req.supabase
        .from('reviews')
        .select('id, user_id, charger_id, booking_id, rating, comment, created_at', {
            count: 'exact'
        })
        .eq('charger_id', chargerId);

    if (ratingFilter !== null) {
        query = query.eq('rating', ratingFilter);
    }

    const { data: reviews, count, error } = await query
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

    if (error) {
        throw error;
    }

    // Do not expose raw reviewer user_id publicly; only expose ownership flag for caller
    const sanitizedReviews = (reviews || []).map((r) => ({
        id: r.id,
        charger_id: r.charger_id,
        booking_id: r.booking_id,
        rating: r.rating,
        comment: r.comment,
        created_at: r.created_at,
        is_verified_booking: Boolean(r.booking_id),
        is_own: Boolean(req.user && r.user_id === req.user.id)
    }));

    return sendSuccess(res, {
        statusCode: 200,
        message: 'Charger reviews fetched successfully',
        data: {
            charger_id: charger.id,
            charger_name: charger.name,
            average_rating: computeAverageRating(charger.sum_ratings, charger.total_ratings),
            total_ratings: charger.total_ratings || 0,
            count: sanitizedReviews.length,
            total: count ?? sanitizedReviews.length,
            reviews: sanitizedReviews
        }
    });
});

// GET /api/reviews/my
const getMyReviews = asyncHandler(async (req, res) => {
    const limit = req.query.limit !== undefined ? Number(req.query.limit) : 20;
    const offset = req.query.offset !== undefined ? Number(req.query.offset) : 0;

    const { data: reviews, count, error } = await req.supabase
        .from('reviews')
        .select(
            `id, charger_id, booking_id, rating, comment, created_at,
             charger:chargers ( id, name, address, city, image_url )`,
            { count: 'exact' }
        )
        .eq('user_id', req.user.id)
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

    if (error) {
        throw error;
    }

    return sendSuccess(res, {
        statusCode: 200,
        message: 'Your reviews fetched successfully',
        data: {
            count: (reviews || []).length,
            total: count ?? (reviews || []).length,
            reviews: reviews || []
        }
    });
});

// POST /api/reviews
const createReview = asyncHandler(async (req, res) => {
    const { charger_id, booking_id = null, rating, comment = null } = req.body;
    const cleanChargerId = charger_id.trim();

    const { data: charger, error: chargerError } = await req.supabase
        .from('chargers')
        .select('id, owner_id, is_active')
        .eq('id', cleanChargerId)
        .maybeSingle();

    if (chargerError) {
        throw chargerError;
    }

    if (!charger || !charger.is_active) {
        throw createHttpError(404, 'Charging station not found');
    }

    if (charger.owner_id === req.user.id) {
        throw createHttpError(403, 'Charger owners cannot review their own station');
    }

    let cleanBookingId = null;
    if (booking_id) {
        cleanBookingId = booking_id.trim();

        const { data: booking, error: bookingError } = await req.supabase
            .from('bookings')
            .select('id, user_id, charger_id, status')
            .eq('id', cleanBookingId)
            .maybeSingle();

        if (bookingError) {
            throw bookingError;
        }

        if (!booking) {
            throw createHttpError(404, 'Referenced booking not found');
        }

        if (booking.user_id !== req.user.id) {
            throw createHttpError(403, 'You can only review your own bookings');
        }

        if (booking.charger_id !== cleanChargerId) {
            throw createHttpError(400, 'Booking does not belong to the specified charger');
        }

        if (booking.status !== 'completed') {
            throw createHttpError(400, 'You can only submit a booking review after the booking is completed');
        }
    } else {
        // Prevent duplicate unlinked reviews by the same user on the same charger
        const { data: existingReview, error: dupError } = await req.supabase
            .from('reviews')
            .select('id')
            .eq('user_id', req.user.id)
            .eq('charger_id', cleanChargerId)
            .is('booking_id', null)
            .maybeSingle();

        if (dupError) {
            throw dupError;
        }

        if (existingReview) {
            throw createHttpError(409, 'You have already reviewed this charger. Update your existing review instead.');
        }
    }

    const { data: review, error: insertError } = await req.supabase
        .from('reviews')
        .insert([
            {
                user_id: req.user.id,
                charger_id: cleanChargerId,
                booking_id: cleanBookingId,
                rating: Number(rating),
                comment: comment ? comment.trim() : null
            }
        ])
        .select('id, user_id, charger_id, booking_id, rating, comment, created_at')
        .single();

    if (insertError) {
        if (insertError.code === '23505') {
            throw createHttpError(409, 'A review for this booking already exists');
        }
        throw insertError;
    }

    const { data: updatedCharger } = await req.supabase
        .from('chargers')
        .select('total_ratings, sum_ratings')
        .eq('id', cleanChargerId)
        .maybeSingle();

    return sendSuccess(res, {
        statusCode: 201,
        message: 'Review submitted successfully',
        data: {
            review,
            charger_rating: updatedCharger
                ? {
                      total_ratings: updatedCharger.total_ratings || 0,
                      average_rating: computeAverageRating(
                          updatedCharger.sum_ratings,
                          updatedCharger.total_ratings
                      )
                  }
                : null
        }
    });
});

// PATCH /api/reviews/:id
const updateReview = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const updates = {};

    if (Object.prototype.hasOwnProperty.call(req.body, 'rating')) {
        updates.rating = Number(req.body.rating);
    }
    if (Object.prototype.hasOwnProperty.call(req.body, 'comment')) {
        updates.comment = req.body.comment === null ? null : req.body.comment.trim();
    }

    const { data: review, error } = await req.supabase
        .from('reviews')
        .update(updates)
        .eq('id', id)
        .eq('user_id', req.user.id)
        .select('id, user_id, charger_id, booking_id, rating, comment, created_at')
        .single();

    if (error) {
        throw error;
    }

    return sendSuccess(res, {
        statusCode: 200,
        message: 'Review updated successfully',
        data: { review }
    });
});

// DELETE /api/reviews/:id
const deleteReview = asyncHandler(async (req, res) => {
    const { id } = req.params;

    const { error } = await req.supabase
        .from('reviews')
        .delete()
        .eq('id', id)
        .eq('user_id', req.user.id);

    if (error) {
        throw error;
    }

    return sendSuccess(res, {
        statusCode: 200,
        message: 'Review deleted successfully'
    });
});

module.exports = {
    getChargerReviews,
    getMyReviews,
    createReview,
    updateReview,
    deleteReview
};
