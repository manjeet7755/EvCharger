import { supabase, isSupabaseConfigured } from './supabase';

const EARTH_RADIUS_KM = 6371;
const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '');

const toRad = (deg) => (deg * Math.PI) / 180;

export function calculateDistanceKm(lat1, lng1, lat2, lng2) {
  const aLat = Number(lat1);
  const aLng = Number(lng1);
  const bLat = Number(lat2);
  const bLng = Number(lng2);

  if (
    !Number.isFinite(aLat) ||
    !Number.isFinite(aLng) ||
    !Number.isFinite(bLat) ||
    !Number.isFinite(bLng) ||
    aLat < -90 || aLat > 90 || bLat < -90 || bLat > 90 ||
    aLng < -180 || aLng > 180 || bLng < -180 || bLng > 180
  ) {
    return null;
  }

  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;

  return Number((EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))).toFixed(2));
}

export function formatDistanceLabel(distanceKm) {
  if (distanceKm === null || distanceKm === undefined || !Number.isFinite(distanceKm)) {
    return null;
  }
  if (distanceKm < 1) {
    return `${Math.round(distanceKm * 1000)} m`;
  }
  return `${distanceKm.toFixed(1)} km`;
}

export function scoreChargerSuggestion(charger, { distanceKm = null, preferredConnector = null } = {}) {
  let score = 0;

  if (distanceKm !== null && Number.isFinite(distanceKm)) {
    const proximityRatio = Math.max(0, 1 - distanceKm / 50);
    score += 50 * proximityRatio;
  } else {
    score += 20;
  }

  const isAvailable = charger.status === 'Available' && (charger.availablePorts ?? 1) > 0;
  if (isAvailable) {
    score += 20;
  }

  if (preferredConnector && preferredConnector !== 'any') {
    const matches = (charger.connectors || []).some(
      (c) => String(c.type || '').toLowerCase() === String(preferredConnector).toLowerCase()
    );
    score += matches ? 20 : 0;
  } else {
    score += 10;
  }

  const rating = Number(charger.rating) || 0;
  score += rating > 0 ? (rating / 5) * 10 : 6;

  return Math.round(score);
}

/**
 * Normalize either a flat DB/API charger row or a rich mockData charger object
 * into the consistent structure expected by ChargerCard, InteractiveMap, and BookingFlowModal.
 */
export function normalizeCharger(raw, userLocation = null, preferredConnector = null) {
  if (!raw) return null;

  const lat = raw.latitude ?? raw.lat ?? null;
  const lng = raw.longitude ?? raw.lng ?? null;

  const computedDistanceKm =
    raw.distance_km !== undefined && raw.distance_km !== null
      ? Number(raw.distance_km)
      : userLocation
        ? calculateDistanceKm(userLocation.lat, userLocation.lng, lat, lng)
        : null;

  const distanceText =
    computedDistanceKm !== null
      ? formatDistanceLabel(computedDistanceKm)
      : raw.distance || null;

  const hasConnectorsArray = Array.isArray(raw.connectors) && raw.connectors.length > 0;
  const connectors = hasConnectorsArray
    ? raw.connectors
    : [
        {
          type: raw.connector_type || 'CCS2',
          power: `${raw.power_kw ?? 50} kW`,
          current: String(raw.charging_type || '').toUpperCase().includes('AC') ? 'AC' : 'DC',
          status: raw.is_available === false ? 'Occupied' : 'Available',
          price: Number(raw.price_per_kwh ?? 15)
        }
      ];

  const pricing = raw.pricing || {
    currency: '₹',
    perKwh: Number(raw.price_per_kwh ?? 15)
  };

  const totalRatings = Number(raw.total_ratings ?? raw.reviewsCount ?? 0);
  const sumRatings = Number(raw.sum_ratings ?? 0);
  const rating =
    raw.rating !== undefined
      ? Number(raw.rating)
      : raw.average_rating !== undefined
        ? Number(raw.average_rating)
        : totalRatings > 0
          ? Number((sumRatings / totalRatings).toFixed(1))
          : 4.5;

  const isAvailable =
    raw.status !== undefined
      ? raw.status === 'Available'
      : raw.is_available !== false && raw.is_active !== false;

  const normalized = {
    ...raw,
    latitude: lat !== null ? Number(lat) : null,
    longitude: lng !== null ? Number(lng) : null,
    connectors,
    pricing,
    status: isAvailable ? 'Available' : 'Occupied',
    availablePorts: raw.availablePorts ?? (isAvailable ? 1 : 0),
    totalPorts: raw.totalPorts ?? 1,
    rating,
    reviewsCount: raw.reviewsCount ?? totalRatings,
    images:
      Array.isArray(raw.images) && raw.images.length > 0
        ? raw.images
        : raw.image_url
          ? [raw.image_url]
          : ['https://images.unsplash.com/photo-1593941707882-a5bba14938c7?auto=format&fit=crop&w=600&q=80'],
    distanceKm: computedDistanceKm,
    distance: distanceText
  };

  normalized.recommendationScore =
    raw.recommendation_score !== undefined && raw.recommendation_score !== null
      ? Number(raw.recommendation_score)
      : scoreChargerSuggestion(normalized, {
          distanceKm: computedDistanceKm,
          preferredConnector
        });

  return normalized;
}

export async function fetchNearbyChargersFromApi({
  lat,
  lng,
  radiusKm = 50,
  connector,
  availableOnly = false,
  sortBy = 'recommended'
}) {
  const params = new URLSearchParams({
    lat: String(lat),
    lng: String(lng),
    radius_km: String(radiusKm),
    sort_by: sortBy
  });

  if (connector && connector !== 'any') {
    params.set('connector_type', connector);
  }
  if (availableOnly) {
    params.set('available_only', 'true');
  }

  let accessToken = null;
  if (isSupabaseConfigured && supabase) {
    try {
      const { data } = await supabase.auth.getSession();
      accessToken = data?.session?.access_token || null;
    } catch {
      accessToken = null;
    }
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 3500);

  try {
    const response = await fetch(`${API_BASE_URL}/api/chargers/nearby?${params.toString()}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {})
      },
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error(`Backend responded with ${response.status}`);
    }

    const payload = await response.json();
    if (!payload?.success || !Array.isArray(payload?.data?.chargers)) {
      throw new Error('Unexpected API response format');
    }

    return payload.data;
  } finally {
    clearTimeout(timeoutId);
  }
}
