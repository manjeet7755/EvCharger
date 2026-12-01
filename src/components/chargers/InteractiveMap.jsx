import React, { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

import {
  Zap,
  Navigation,
  Layers,
  ArrowRight,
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

// Adjust map when selected charger changes
function MapUpdater({ selectedCharger }) {
  const map = useMap();

  useEffect(() => {
    if (!selectedCharger) return;

    const lat = Number(selectedCharger.latitude ?? selectedCharger.lat);
    const lng = Number(selectedCharger.longitude ?? selectedCharger.lng);

    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      map.flyTo([lat, lng], Math.max(map.getZoom(), 14), {
        duration: 1,
      });
    }
  }, [selectedCharger, map]);

  return null;
}

export default function InteractiveMap({
  chargers = [],
  selectedCharger,
  onSelectCharger,
  onBook,
}) {
  const [showSatellite, setShowSatellite] = React.useState(false);

  // Only render chargers having valid coordinates
  const validChargers = chargers.filter((charger) => {
    const lat = Number(charger.latitude ?? charger.lat);
    const lng = Number(charger.longitude ?? charger.lng);

    return Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      lat >= -90 &&
      lat <= 90 &&
      lng >= -180 &&
      lng <= 180;
  });

  // Find selected charger coordinates
  const selectedLat = selectedCharger
    ? Number(selectedCharger.latitude ?? selectedCharger.lat)
    : null;

  const selectedLng = selectedCharger
    ? Number(selectedCharger.longitude ?? selectedCharger.lng)
    : null;

  return (
    <div className="relative w-full h-[450px] lg:h-full min-h-[440px] rounded-2xl overflow-hidden border border-[#214438] shadow-card-glow">

      {/* Map */}
      <MapContainer
        center={DEFAULT_CENTER}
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

        {/* Automatically focus selected charger */}
        <MapUpdater selectedCharger={selectedCharger} />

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
      <div className="absolute top-4 left-4 right-4 z-[1000] flex items-center justify-between pointer-events-none">

        {/* Location label */}
        <div className="pointer-events-auto flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-[#0D2921]/95 border border-[#214438] text-xs font-semibold text-[#F5F7F6] shadow-card-glow">
          <Navigation className="w-3.5 h-3.5 text-[#20D995]" />
          <span>Charging Stations</span>
        </div>

        {/* Layer toggle */}
        <button
          type="button"
          onClick={() => setShowSatellite((prev) => !prev)}
          className="pointer-events-auto flex items-center space-x-2 p-2.5 rounded-xl bg-[#0D2921]/95 border border-[#214438] text-[#A5B8AF] hover:text-[#20D995] transition-colors shadow-card-glow"
          title="Toggle map layer"
        >
          <Layers className="w-4 h-4" />
          <span className="text-xs font-semibold">
            {showSatellite ? 'Street Map' : 'Satellite'}
          </span>
        </button>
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