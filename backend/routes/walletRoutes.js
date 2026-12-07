const express = require('express');
const {
    getWalletSummary,
    topUpWallet,
    payBookingWithWallet,
    refundBookingPayment,
    redeemEvPoints
} = require('../controllers/walletControler');
const { authenticate } = require('../middleware/authMiddleware');
const { validateRequest } = require('../middleware/validateMiddleware');
const {
    validateTopUp,
    validatePayBooking,
    validateRefundBooking,
    validateRedeemPoints
} = require('../validators/walletValidator');

const router = express.Router();

// All wallet routes require authenticated Supabase JWT
router.use(authenticate);

router.get('/', getWalletSummary);
router.post('/topup', validateRequest(validateTopUp), topUpWallet);
router.post('/pay', validateRequest(validatePayBooking), payBookingWithWallet);
router.post('/refund', validateRequest(validateRefundBooking), refundBookingPayment);
router.post('/redeem-points', validateRequest(validateRedeemPoints), redeemEvPoints);

module.exports = router;
