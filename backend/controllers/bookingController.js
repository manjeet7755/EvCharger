const supabase = require('../config/db');

// CREATE booking
const createBooking = async (req, res, next) => {
    try {
        const {
            charger_id,
            customer_name,
            customer_email,
            booking_date,
            start_time,
            duration
        } = req.body;

        // Validate required fields
        if (
            !charger_id ||
            !customer_name ||
            !customer_email ||
            !booking_date ||
            !start_time ||
            !duration
        ) {
            return res.status(400).json({
                success: false,
                message: 'All booking fields are required'
            });
        }

        if (!Number.isFinite(Number(duration)) || Number(duration) <= 0) {
            return res.status(400).json({
                success: false,
                message: 'Duration must be a positive number'
            });
        }

        // Insert booking into Supabase
        const { data, error } = await supabase
            .from('bookings')
            .insert([{
                charger_id,
                customer_name,
                customer_email,
                booking_date,
                start_time,
                duration: Number(duration)
            }])
            .select()
            .single();

        if (error) throw error;

        res.status(201).json({
            success: true,
            message: 'Booking created successfully',
            booking: data
        });

    } catch (error) {
        next(error);
    }
};

// GET all bookings
const getAllBookings = async (req, res, next) => {
    try {
        const { data, error } = await supabase
            .from('bookings')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) throw error;

        res.status(200).json({
            success: true,
            count: data.length,
            bookings: data
        });

    } catch (error) {
        next(error);
    }
};

module.exports = {
    createBooking,
    getAllBookings
};