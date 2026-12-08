const { validateBodyFields } = require('../middleware/validateMiddleware');

const validateRegister = validateBodyFields({
    email: {
        required: true,
        type: 'string',
        isEmail: true,
        maxLength: 254
    },
    password: {
        required: true,
        type: 'string',
        minLength: 6,
        maxLength: 128
    },
    full_name: {
        required: false,
        type: 'string',
        minLength: 1,
        maxLength: 120
    },
    firstName: {
        required: false,
        type: 'string',
        maxLength: 60
    },
    lastName: {
        required: false,
        type: 'string',
        maxLength: 60
    },
    phone: {
        required: false,
        type: 'string',
        pattern: /^[+\d\s()-]{7,20}$/,
        patternMessage: 'phone must be a valid phone number (7-20 digits/symbols)'
    }
});

const validateLogin = validateBodyFields({
    email: {
        required: true,
        type: 'string',
        isEmail: true,
        maxLength: 254
    },
    password: {
        required: true,
        type: 'string',
        minLength: 1,
        maxLength: 128
    }
});

const validateRefreshToken = validateBodyFields({
    refresh_token: {
        required: true,
        type: 'string',
        minLength: 10
    }
});

const validateForgotPassword = validateBodyFields({
    email: {
        required: true,
        type: 'string',
        isEmail: true,
        maxLength: 254
    }
});

const validateUpdatePassword = validateBodyFields({
    password: {
        required: true,
        type: 'string',
        minLength: 6,
        maxLength: 128
    }
});

module.exports = {
    validateRegister,
    validateLogin,
    validateRefreshToken,
    validateForgotPassword,
    validateUpdatePassword
};
