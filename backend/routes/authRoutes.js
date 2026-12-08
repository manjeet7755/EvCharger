const express = require('express');
const {
    register,
    login,
    refreshToken,
    logout,
    getMe,
    forgotPassword,
    updatePassword
} = require('../controllers/authController');
const { authenticate } = require('../middleware/authMiddleware');
const { validateRequest } = require('../middleware/validateMiddleware');
const {
    validateRegister,
    validateLogin,
    validateRefreshToken,
    validateForgotPassword,
    validateUpdatePassword
} = require('../validators/authValidator');

const router = express.Router();

// Public auth endpoints
router.post('/register', validateRequest(validateRegister), register);
router.post('/login', validateRequest(validateLogin), login);
router.post('/refresh', validateRequest(validateRefreshToken), refreshToken);
router.post('/forgot-password', validateRequest(validateForgotPassword), forgotPassword);

// Protected auth endpoints
router.get('/me', authenticate, getMe);
router.post('/logout', authenticate, logout);
router.patch('/password', authenticate, validateRequest(validateUpdatePassword), updatePassword);

module.exports = router;
