import React, { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle, CircleMarker, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

import {
  Zap,
  Navigation,
  Layers,
  ArrowRight,
  Crosshair,
  Loader2,
} from 'lucide-react';

import { Link } from 'react-router-dom';

// Default location: Greater Noida
const DEFAULT_CENTER = [28.4744, 77.5040];

// Custom EV marker
const evIcon = L.divIcon({
  className: 'ev-map-marker-wrapper',
  html: `
    <div class="ev-map-marker">
      <span>⚡</span>
    </div>
  `,
  iconSize: [40, 40],
  iconAnchor: [20, 20],
});

// Selected marker
const selectedEvIcon = L.divIcon({
  className: 'ev-map-marker-wrapper',
  html: `
    <div class="ev-map-marker ev-map-marker-selected">
      <span>⚡</span>
    </div>
  `,
  iconSize: [44, 44],
  iconAnchor: [22, 22],
});

const MapUpdater = ({ center, zoom }) => {
  const map = useMap();

  useEffect(() => {
    if (!center || !Array.isArray(center) || center.length !== 2) {
      return;
    }

    const lat = Number(center[0]);
    const lng = Number(center[1]);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return;
    }

    map.flyTo([lat, lng], zoom || 13, {
      animate: true,
      duration: 1.2,
    });
  }, [map, center?.[0], center?.[1], zoom]);

  return null;
};

export default function InteractiveMap({
  chargers = [],
  selectedCharger,
  onSelectCharger,
  onBook,
  userLocation = null,
  onLocateMe,
  locating = false,
  focusUserTrigger = 0,
}) {
  const [showSatellite, setShowSatellite] = React.useState(false);

  // Only render chargers having valid coordinates
  const validChargers = chargers.filter((charger) => {
    const lat = Number(charger.latitude ?? charger.lat);
    const lng = Number(charger.longitude ?? charger.lng);

    return (
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180
    );
  });

  // Determine active focus center (selected charger, or user live location, or default)
  const selectedLat = selectedCharger
    ? Number(selectedCharger.latitude ?? selectedCharger.lat)
    : null;
  const selectedLng = selectedCharger
    ? Number(selectedCharger.longitude ?? selectedCharger.lng)
    : null;

  const hasValidSelected = Number.isFinite(selectedLat) && Number.isFinite(selectedLng);

  const [mapCenter, setMapCenter] = React.useState(DEFAULT_CENTER);
  const [mapZoom, setMapZoom] = React.useState(12);

  useEffect(() => {
    if (hasValidSelected) {
      setMapCenter([selectedLat, selectedLng]);
      setMapZoom(14);
    }
  }, [hasValidSelected, selectedLat, selectedLng]);

  useEffect(() => {
    if (userLocation && Number.isFinite(userLocation.lat) && Number.isFinite(userLocation.lng)) {
      setMapCenter([userLocation.lat, userLocation.lng]);
      setMapZoom(13);
    }
  }, [userLocation?.lat, userLocation?.lng, focusUserTrigger]);

  return (
    <div className="relative w-full h-[450px] lg:h-full min-h-[440px] rounded-2xl overflow-hidden border border-[#214438] shadow-card-glow">

      {/* Map */}
      <MapContainer
        center={userLocation ? [userLocation.lat, userLocation.lng] : DEFAULT_CENTER}
        zoom={12}
        scrollWheelZoom={true}
        className="w-full h-full"
      >

        {/* Standard map / Satellite */}
        {showSatellite ? (
          <TileLayer
            attribution="Tiles &copy; Esri"
            url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
          />
        ) : (
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
        )}

        {/* Automatically fly to selected charger or live location */}
        <MapUpdater center={mapCenter} zoom={mapZoom} />

        {/* Live GPS User Location Indicator */}
        {userLocation && Number.isFinite(userLocation.lat) && Number.isFinite(userLocation.lng) && (
          <>
            <Circle
              center={[userLocation.lat, userLocation.lng]}
              radius={Math.min(Math.max(userLocation.accuracy || 120, 60), 800)}
              pathOptions={{
                color: '#38BDF8',
                fillColor: '#38BDF8',
                fillOpacity: 0.14,
                weight: 1,
              }}
            />
            <CircleMarker
              center={[userLocation.lat, userLocation.lng]}
              radius={8}
              pathOptions={{
                color: '#FFFFFF',
                fillColor: '#0EA5E9',
                fillOpacity: 1,
                weight: 2.5,
              }}
            >
              <Popup>
                <div style={{ minWidth: '150px' }}>
                  <strong>Your Live Location</strong>
                  <div style={{ marginTop: '4px', fontSize: '12px' }}>
                    {userLocation.lat.toFixed(4)}, {userLocation.lng.toFixed(4)}
                  </div>
                </div>
              </Popup>
            </CircleMarker>
          </>
        )}

        {/* Charger markers */}
        {validChargers.map((charger) => {
          const lat = Number(charger.latitude ?? charger.lat);
          const lng = Number(charger.longitude ?? charger.lng);

          const isSelected = selectedCharger?.id === charger.id;

          return (
            <Marker
              key={charger.id}
              position={[lat, lng]}
              icon={isSelected ? selectedEvIcon : evIcon}
              eventHandlers={{
                click: () => onSelectCharger?.(charger),
              }}
            >
              <Popup>
                <div style={{ minWidth: '180px' }}>
                  <strong>{charger.name}</strong>

                  <div style={{ marginTop: '5px' }}>
                    {charger.address}
                  </div>

                  {charger.distance && (
                    <div style={{ marginTop: '4px', color: '#0DAB75', fontWeight: 'bold' }}>
                      {charger.distance}
                    </div>
                  )}

                  <div style={{ marginTop: '5px' }}>
                    {charger.status}
                  </div>

                  <div style={{ marginTop: '5px' }}>
                    {charger.pricing?.currency ?? '₹'}
                    {charger.pricing?.perKwh ?? '--'}/kWh
                  </div>

                  <div style={{ marginTop: '5px' }}>
                    {charger.availablePorts ?? 0} ports available
                  </div>

                  <button
                    onClick={() => onBook?.(charger)}
                    style={{
                      marginTop: '10px',
                      padding: '8px 12px',
                      borderRadius: '8px',
                      background: '#20D995',
                      color: '#061A15',
                      border: 'none',
                      cursor: 'pointer',
                      fontWeight: 'bold',
                    }}
                  >
                    Book Slot
                  </button>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>

      {/* Top map controls */}
      <div className="absolute top-4 left-4 right-4 z-[1000] flex items-center justify-between gap-2 pointer-events-none">

        {/* Location label */}
        <div className="pointer-events-auto flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-[#0D2921]/95 border border-[#214438] text-xs font-semibold text-[#F5F7F6] shadow-card-glow">
          <Navigation className="w-3.5 h-3.5 text-[#20D995]" />
          <span>{userLocation ? 'Live GPS Active' : 'Charging Stations'}</span>
        </div>

        <div className="flex items-center space-x-2 pointer-events-auto">
          {/* Use Live Location button */}
          {onLocateMe && (
            <button
              type="button"
              onClick={onLocateMe}
              disabled={locating}
              className="flex items-center space-x-1.5 px-3 py-2 rounded-xl bg-[#0D2921]/95 border border-[#214438] text-[#20D995] hover:border-[#20D995] transition-colors shadow-card-glow disabled:opacity-60"
              title="Center on live location"
            >
              {locating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Crosshair className="w-4 h-4" />
              )}
              <span className="text-xs font-semibold">
                {locating ? 'Locating...' : 'Near Me'}
              </span>
            </button>
          )}

          {/* Layer toggle */}
          <button
            type="button"
            onClick={() => setShowSatellite((prev) => !prev)}
            className="flex items-center space-x-2 p-2.5 rounded-xl bg-[#0D2921]/95 border border-[#214438] text-[#A5B8AF] hover:text-[#20D995] transition-colors shadow-card-glow"
            title="Toggle map layer"
          >
            <Layers className="w-4 h-4" />
            <span className="text-xs font-semibold">
              {showSatellite ? 'Street Map' : 'Satellite'}
            </span>
          </button>
        </div>
      </div>

      {/* Coordinate status */}
      {validChargers.length === 0 && (
        <div className="absolute top-20 left-4 right-4 z-[1000]">
          <div className="p-3 rounded-xl bg-[#0D2921]/95 border border-amber-500/40 text-amber-300 text-xs">
            No chargers with valid coordinates found. Check your charger data.
          </div>
        </div>
      )}

      {/* Selected charger quick card */}
      {selectedCharger && (
        <div className="absolute bottom-4 left-4 right-4 z-[1000]">
          <div className="bg-[#0D2921]/95 backdrop-blur-xl border border-[#20D995] rounded-2xl p-4 shadow-mint-glow flex flex-col sm:flex-row items-center justify-between gap-4">

            <div className="flex items-center space-x-3.5 w-full sm:w-auto min-w-0">
              <div className="w-12 h-12 rounded-xl bg-[#20D995]/20 border border-[#20D995]/40 flex items-center justify-center shrink-0">
                <Zap className="w-6 h-6 text-[#20D995]" />
              </div>

              <div className="truncate">
                <div className="flex items-center space-x-2">
                  <h4 className="text-sm sm:text-base font-bold text-[#F5F7F6] truncate">
                    {selectedCharger.name}
                  </h4>

                  <span className="text-[10px] bg-[#20D995]/20 text-[#20D995] font-bold px-2 py-0.5 rounded-full shrink-0">
                    {selectedCharger.status}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-[#A5B8AF] mt-1">
                  <span>
                    {selectedCharger.distance ?? 'Distance unavailable'}
                  </span>

                  <span>•</span>

                  <span>
                    {selectedCharger.pricing?.currency ?? '₹'}
                    {selectedCharger.pricing?.perKwh ?? '--'}/kWh
                  </span>

                  <span>•</span>

                  <span>
                    {selectedCharger.availablePorts ?? 0} ports
                  </span>
                </div>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex items-center space-x-2 w-full sm:w-auto justify-end shrink-0">

              <Link
                to={`/chargers/${selectedCharger.id}`}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#061A15] text-[#F5F7F6] border border-[#214438] hover:border-[#20D995] hover:text-[#20D995] transition-all"
              >
                Details
              </Link>

              <button
                type="button"
                onClick={() => onBook?.(selectedCharger)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-[#20D995] text-[#061A15] hover:bg-[#1ab87e] transition-all flex items-center space-x-1.5"
              >
                <span>Book Slot</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
