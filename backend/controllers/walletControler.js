const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, createHttpError } = require('../utils/responseHandler');

const mapWalletRpcError = (error) => {
    if (!error) return null;

    if (error.code === '42883') {
        return createHttpError(
            500,
            'Wallet & Payment RPC functions are not installed yet. Run the Wallet SQL setup in Supabase SQL Editor.'
        );
    }
    if (error.code === 'P0002' || /not found/i.test(error.message || '')) {
        return createHttpError(404, error.message || 'Target record was not found');
    }
    if (error.code === '23505' || /already paid|already refunded/i.test(error.message || '')) {
        return createHttpError(409, error.message || 'Duplicate or already-processed payment');
    }
    if (error.code === '22023' || error.code === '23514' || error.code === 'P0001') {
        return createHttpError(400, error.message || 'Invalid wallet or payment operation');
    }
    if (error.code === '42501') {
        return createHttpError(403, error.message || 'Not authorized to perform this financial action');
    }
    return error;
};

// GET /api/wallet
const getWalletSummary = asyncHandler(async (req, res) => {
    const { data: profile, error: profileError } = await req.supabase
        .from('profiles')
        .select('id, full_name, wallet_balance, ev_points, is_owner')
        .eq('id', req.user.id)
        .maybeSingle();

    if (profileError) {
        throw profileError;
    }

    if (!profile) {
        throw createHttpError(404, 'User profile not found');
    }

    const { data: recentTransactions, error: txError } = await req.supabase
        .from('wallet_transactions')
        .select('id, type, category, amount, description, reference_id, balance_after, created_at')
        .eq('user_id', req.user.id)
        .order('created_at', { ascending: false })
        .limit(10);

    if (txError) {
        throw txError;
    }

    const { data: allTxAmounts, error: statsError } = await req.supabase
        .from('wallet_transactions')
        .select('type, category, amount')
        .eq('user_id', req.user.id);

    if (statsError) {
        throw statsError;
    }

    const summary = (allTxAmounts || []).reduce(
        (acc, tx) => {
            const amt = Number(tx.amount) || 0;
            if (tx.type === 'credit') acc.total_credited += amt;
            if (tx.type === 'debit') acc.total_debited += amt;
            if (tx.category === 'earning') acc.total_host_earnings += amt;
            return acc;
        },
        { total_credited: 0, total_debited: 0, total_host_earnings: 0 }
    );

    return sendSuccess(res, {
        statusCode: 200,
        message: 'Wallet summary fetched successfully',
        data: {
            wallet_balance: Number(profile.wallet_balance || 0),
            ev_points: Number(profile.ev_points || 0),
            currency: 'INR',
            summary: {
                total_credited: Number(summary.total_credited.toFixed(2)),
                total_debited: Number(summary.total_debited.toFixed(2)),
                total_host_earnings: Number(summary.total_host_earnings.toFixed(2))
            },
            recent_transactions: recentTransactions || []
        }
    });
});

// POST /api/wallet/topup
const topUpWallet = asyncHandler(async (req, res) => {
    const { amount, payment_method = 'upi', idempotency_key = null } = req.body;

    const { data, error } = await req.supabase.rpc('wallet_top_up', {
        p_amount: Number(amount),
        p_payment_method: payment_method,
        p_idempotency_key: idempotency_key ? idempotency_key.trim() : null
    });

    if (error) {
        throw mapWalletRpcError(error);
    }

    return sendSuccess(res, {
        statusCode: 201,
        message: 'Wallet topped up successfully',
        data
    });
});

// POST /api/wallet/pay
const payBookingWithWallet = asyncHandler(async (req, res) => {
    const { booking_id } = req.body;

    const { data, error } = await req.supabase.rpc('pay_booking_with_wallet', {
        p_booking_id: booking_id.trim()
    });

    if (error) {
        throw mapWalletRpcError(error);
    }

    return sendSuccess(res, {
        statusCode: 200,
        message: 'Booking paid successfully via wallet',
        data
    });
});

// POST /api/wallet/refund
const refundBookingPayment = asyncHandler(async (req, res) => {
    const { booking_id, reason = 'Booking Cancellation' } = req.body;

    const { data, error } = await req.supabase.rpc('refund_booking_to_wallet', {
        p_booking_id: booking_id.trim(),
        p_reason: reason ? reason.trim() : 'Booking Cancellation'
    });

    if (error) {
        throw mapWalletRpcError(error);
    }

    return sendSuccess(res, {
        statusCode: 200,
        message: 'Booking payment refunded to wallet successfully',
        data
    });
});

// POST /api/wallet/redeem-points
const redeemEvPoints = asyncHandler(async (req, res) => {
    const { points } = req.body;

    const { data, error } = await req.supabase.rpc('redeem_ev_points', {
        p_points: Number(points)
    });

    if (error) {
        throw mapWalletRpcError(error);
    }

    return sendSuccess(res, {
        statusCode: 200,
        message: 'EV points redeemed to wallet balance successfully',
        data
    });
});

module.exports = {
    getWalletSummary,
    topUpWallet,
    payBookingWithWallet,
    refundBookingPayment,
    redeemEvPoints
};
