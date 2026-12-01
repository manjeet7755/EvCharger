const supabase = require('../config/db');

// GET all chargers
const getAllChargers = async (req, res, next) => {
    try {
        const { data, error } = await supabase
            .from('chargers')
            .select('*');

        if (error) throw error;

        res.status(200).json({
            success: true,
            count: data.length,
            chargers: data
        });
    } catch (error) {
        next(error);
    }
};

// GET charger by ID
const getChargerById = async (req, res, next) => {
    try {
        const { id } = req.params;

        const { data, error } = await supabase
            .from('chargers')
            .select('*')
            .eq('id', id)
            .single();

        if (error) throw error;

        res.status(200).json({
            success: true,
            charger: data
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    getAllChargers,
    getChargerById
};