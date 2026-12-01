import React from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup
} from 'react-leaflet';

import 'leaflet/dist/leaflet.css';

export default function ChargerMap({
  chargers = [],
  selectedCharger,
  onSelectCharger
}) {
  const center = [28.4744, 77.5040];

  return (
    <MapContainer
      center={center}
      zoom={13}
      scrollWheelZoom={true}
      style={{ height: '100%', width: '100%' }}
    >
      <TileLayer
        attribution='&copy; OpenStreetMap contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {chargers.map((charger) => (
        <Marker
          key={charger._id || charger.id}
          position={[
            charger.latitude,
            charger.longitude
          ]}
          eventHandlers={{
            click: () => onSelectCharger?.(charger)
          }}
        >
          <Popup>
            <div>
              <strong>{charger.name}</strong>
              <br />
              {charger.power}
              <br />
              {charger.price}
              <br />

              <button
                onClick={() => onSelectCharger?.(charger)}
              >
                View Charger
              </button>
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}