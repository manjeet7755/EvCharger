const express = require('express');
const {
    getWalletTransactions,
    getPayments,
    getPaymentById
} = require('../controllers/transactionController');
const { authenticate } = require('../middleware/authMiddleware');
const { validateRequest } = require('../middleware/validateMiddleware');
const {
    validateListTransactionsQuery,
    validateListPaymentsQuery
} = require('../validators/walletValidator');

const router = express.Router();

// All transaction and payment history routes require authentication
router.use(authenticate);

router.get('/payments', validateRequest(validateListPaymentsQuery), getPayments);
router.get('/payments/:id', getPaymentById);
router.get('/', validateRequest(validateListTransactionsQuery), getWalletTransactions);

module.exports = router;
