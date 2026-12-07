const EARTH_RADIUS_KM = 6371;

const toRadians = (degrees) => (degrees * Math.PI) / 180;

const parseCoordinate = (value) => {
    if (value === null || value === undefined || value === '') return null;
    const num = Number(value);
    return Number.isFinite(num) ? num : null;
};

const isValidLatitude = (lat) => {
    const num = parseCoordinate(lat);
    return num !== null && num >= -90 && num <= 90;
};

const isValidLongitude = (lng) => {
    const num = parseCoordinate(lng);
    return num !== null && num >= -180 && num <= 180;
};

/**
 * Haversine great-circle distance in kilometers (rounded to 2 decimals).
 */
const calculateDistanceKm = (lat1, lng1, lat2, lng2) => {
    const aLat = parseCoordinate(lat1);
    const aLng = parseCoordinate(lng1);
    const bLat = parseCoordinate(lat2);
    const bLng = parseCoordinate(lng2);

    if (
        !isValidLatitude(aLat) ||
        !isValidLongitude(aLng) ||
        !isValidLatitude(bLat) ||
        !isValidLongitude(bLng)
    ) {
        return null;
    }

    const dLat = toRadians(bLat - aLat);
    const dLng = toRadians(bLng - aLng);

    const h =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRadians(aLat)) *
            Math.cos(toRadians(bLat)) *
            Math.sin(dLng / 2) *
            Math.sin(dLng / 2);

    const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
    return Number((EARTH_RADIUS_KM * c).toFixed(2));
};

const formatDistanceLabel = (distanceKm) => {
    if (distanceKm === null || distanceKm === undefined || !Number.isFinite(distanceKm)) {
        return null;
    }
    if (distanceKm < 1) {
        return `${Math.round(distanceKm * 1000)} m away`;
    }
    return `${distanceKm.toFixed(1)} km away`;
};

const computeAverageRating = (sumRatings, totalRatings) => {
    const total = Number(totalRatings) || 0;
    const sum = Number(sumRatings) || 0;
    if (total <= 0) return 0;
    return Number((sum / total).toFixed(1));
};

/**
 * Compute a 0..100 suggestion score combining proximity, availability,
 * connector compatibility, rating, power, and price preferences.
 */
const scoreChargerRecommendation = (
    charger,
    {
        distanceKm = null,
        radiusKm = 25,
        preferredConnector = null,
        minPowerKw = null,
        maxPricePerKwh = null
    } = {}
) => {
    let score = 0;

    // 1. Proximity (0 - 45 points)
    if (distanceKm !== null && Number.isFinite(distanceKm)) {
        const effectiveRadius = Math.max(Number(radiusKm) || 25, 1);
        const proximityRatio = Math.max(0, 1 - distanceKm / effectiveRadius);
        score += 45 * proximityRatio;
    } else {
        score += 20;
    }

    // 2. Real-time availability (0 or 20 points)
    if (charger.is_available && charger.is_active) {
        score += 20;
    }

    // 3. Connector compatibility (0 - 20 points)
    if (preferredConnector && preferredConnector !== 'any') {
        const matches =
            String(charger.connector_type || '').trim().toLowerCase() ===
            String(preferredConnector).trim().toLowerCase();
        score += matches ? 20 : 0;
    } else {
        score += 10;
    }

    // 4. Community rating (0 - 10 points)
    const avgRating = computeAverageRating(charger.sum_ratings, charger.total_ratings);
    score += avgRating > 0 ? (avgRating / 5) * 10 : 6;

    // 5. Power & Price fit (0 - 5 points)
    let fitPoints = 5;
    if (minPowerKw !== null && Number(charger.power_kw) < Number(minPowerKw)) {
        fitPoints -= 2.5;
    }
    if (maxPricePerKwh !== null && Number(charger.price_per_kwh) > Number(maxPricePerKwh)) {
        fitPoints -= 2.5;
    }
    score += Math.max(0, fitPoints);

    return Math.round(score);
};

const enrichCharger = (charger, options = {}) => {
    const {
        userLat = null,
        userLng = null,
        radiusKm = 25,
        preferredConnector = null,
        minPowerKw = null,
        maxPricePerKwh = null,
        isSaved = undefined
    } = options;

    const distanceKm =
        userLat !== null && userLng !== null
            ? calculateDistanceKm(userLat, userLng, charger.latitude, charger.longitude)
            : null;

    const averageRating = computeAverageRating(charger.sum_ratings, charger.total_ratings);

    const recommendationScore =
        distanceKm !== null
            ? scoreChargerRecommendation(charger, {
                  distanceKm,
                  radiusKm,
                  preferredConnector,
                  minPowerKw,
                  maxPricePerKwh
              })
            : null;

    const enriched = {
        ...charger,
        average_rating: averageRating,
        distance_km: distanceKm,
        distance_label: formatDistanceLabel(distanceKm),
        recommendation_score: recommendationScore
    };

    if (isSaved !== undefined) {
        enriched.is_saved = Boolean(isSaved);
    }

    return enriched;
};

module.exports = {
    isValidLatitude,
    isValidLongitude,
    calculateDistanceKm,
    formatDistanceLabel,
    computeAverageRating,
    scoreChargerRecommendation,
    enrichCharger
};
