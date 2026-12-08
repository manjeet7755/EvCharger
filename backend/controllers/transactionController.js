const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, createHttpError } = require('../utils/responseHandler');
const { isValidUUID } = require('../middleware/validateMiddleware');

// GET /api/transactions
const getWalletTransactions = asyncHandler(async (req, res) => {
    const { type, category } = req.query;
    const limit = req.query.limit !== undefined ? Number(req.query.limit) : 25;
    const offset = req.query.offset !== undefined ? Number(req.query.offset) : 0;

    let query = req.supabase
        .from('wallet_transactions')
        .select('id, user_id, type, category, amount, description, reference_id, balance_after, created_at', {
            count: 'exact'
        })
        .eq('user_id', req.user.id);

    if (type) {
        query = query.eq('type', type);
    }
    if (category) {
        query = query.eq('category', category);
    }

    const { data: transactions, count, error } = await query
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

    if (error) {
        throw error;
    }

    return sendSuccess(res, {
        statusCode: 200,
        message: 'Wallet transactions fetched successfully',
        data: {
            count: transactions.length,
            total: count ?? transactions.length,
            transactions
        }
    });
});

// GET /api/transactions/payments
const getPayments = asyncHandler(async (req, res) => {
    const { status, booking_id } = req.query;
    const limit = req.query.limit !== undefined ? Number(req.query.limit) : 25;
    const offset = req.query.offset !== undefined ? Number(req.query.offset) : 0;

    let query = req.supabase
        .from('payments')
        .select(
            `id, user_id, booking_id, amount, payment_method, transaction_id, status, created_at,
             booking:bookings ( id, booking_date, start_time, end_time, status, charger_id )`,
            { count: 'exact' }
        )
        .eq('user_id', req.user.id);

    if (status) {
        query = query.eq('status', status);
    }
    if (booking_id) {
        query = query.eq('booking_id', booking_id);
    }

    const { data: payments, count, error } = await query
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

    if (error) {
        throw error;
    }

    return sendSuccess(res, {
        statusCode: 200,
        message: 'Payments fetched successfully',
        data: {
            count: payments.length,
            total: count ?? payments.length,
            payments
        }
    });
});

// GET /api/transactions/payments/:id
const getPaymentById = asyncHandler(async (req, res) => {
    const { id } = req.params;
    if (!isValidUUID(id)) {
        throw createHttpError(400, 'Invalid payment id format.');
    }

    const { data: payment, error } = await req.supabase
        .from('payments')
        .select(
            `id, user_id, booking_id, amount, payment_method, transaction_id, status, gateway_response, created_at,
             booking:bookings ( id, booking_date, start_time, end_time, status, payment_status, charger_id )`
        )
        .eq('id', id)
        .eq('user_id', req.user.id)
        .maybeSingle();

    if (error) {
        throw error;
    }

    if (!payment) {
        throw createHttpError(404, 'Payment record not found');
    }

    return sendSuccess(res, {
        statusCode: 200,
        message: 'Payment fetched successfully',
        data: { payment }
    });
});

module.exports = {
    getWalletTransactions,
    getPayments,
    getPaymentById
};
