require('dotenv').config();

const express = require('express');
const cors = require('cors');

const chargerRoutes = require('./routes/chargerRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const errorMiddleware = require('./middleware/errorMiddleware');

const app = express();

// Middleware
app.use(cors({
    origin: process.env.FRONTEND_URL
}));

app.use(express.json());

// Home route
app.get('/', (req, res) => {
    res.send('EVCharger Backend is running!');
});

// Health check
app.get('/api/health', (req, res) => {
    res.status(200).json({
        success: true,
        message: 'Backend is running successfully'
    });
});

// API routes
app.use('/api/chargers', chargerRoutes);
app.use('/api/bookings', bookingRoutes);

// 404 route
app.use((req, res, next) => {
    const error = new Error('API route not found');
    error.status = 404;
    next(error);
});

// Error handling middleware
app.use(errorMiddleware);

// Start server
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});