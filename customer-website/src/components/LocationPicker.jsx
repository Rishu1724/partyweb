import { useEffect, useState } from "react";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { Crosshair, MapPin } from "lucide-react";

const markerIcon = new L.Icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

function PinSelector({ position, onChange }) {
  const map = useMap();
  useEffect(() => {
    if (position) map.flyTo([position.latitude, position.longitude], Math.max(map.getZoom(), 15));
  }, [map, position]);
  useMapEvents({
    click(event) {
      onChange({ latitude: event.latlng.lat, longitude: event.latlng.lng });
    },
  });
  return position ? (
    <Marker position={[position.latitude, position.longitude]} icon={markerIcon} />
  ) : null;
}

export default function LocationPicker({ address, onAddressChange, location, onLocationChange }) {
  const [message, setMessage] = useState("");

  function useCurrentLocation() {
    setMessage("");
    if (!navigator.geolocation) {
      setMessage(
        "Location is not supported by this browser. You can still enter your address or select a pin.",
      );
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        onLocationChange({ latitude: coords.latitude, longitude: coords.longitude });
        setMessage("Location selected. You can drag the pin or tap the map to adjust it.");
      },
      (error) => {
        const messages = {
          1: "Location permission was denied. Enter your address or select your pin on the map instead.",
          2: "Your location could not be determined. Try again or select your pin on the map.",
          3: "Location request timed out. Try again or select your pin on the map.",
        };
        setMessage(
          messages[error.code] || "Could not get your location. Please select your pin on the map.",
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }

  return (
    <section className="location-section">
      <div className="field-heading">
        <div>
          <label>
            Delivery location <span className="required">*</span>
          </label>
          <p>We use this only to deliver and collect your rental items.</p>
        </div>
        <button
          type="button"
          className="button button-outline button-small"
          onClick={useCurrentLocation}
        >
          <Crosshair size={16} /> Use my current location
        </button>
      </div>
      <div className="address-grid">
        <input
          required
          name="line1"
          placeholder="House / flat number"
          value={address.line1}
          onChange={onAddressChange}
        />
        <input
          required
          name="building"
          placeholder="Building / apartment"
          value={address.building}
          onChange={onAddressChange}
        />
        <input
          required
          name="street"
          placeholder="Street"
          value={address.street}
          onChange={onAddressChange}
        />
        <input
          required
          name="area"
          placeholder="Area / locality"
          value={address.area}
          onChange={onAddressChange}
        />
        <input
          required
          name="city"
          placeholder="City"
          value={address.city}
          onChange={onAddressChange}
        />
        <input
          required
          name="postalCode"
          inputMode="numeric"
          placeholder="PIN code"
          value={address.postalCode}
          onChange={onAddressChange}
        />
        <input
          name="landmark"
          placeholder="Landmark (optional)"
          value={address.landmark}
          onChange={onAddressChange}
        />
        <input
          name="instructions"
          placeholder="Delivery instructions (optional)"
          value={address.instructions}
          onChange={onAddressChange}
        />
      </div>
      <div className="map-label">
        <MapPin size={16} />{" "}
        {location ? "Tap the map to move the delivery pin" : "Choose the delivery pin on the map"}
      </div>
      <MapContainer
        center={location ? [location.latitude, location.longitude] : [12.9716, 77.5946]}
        zoom={location ? 16 : 11}
        scrollWheelZoom={false}
        className="location-map"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <PinSelector position={location} onChange={onLocationChange} />
      </MapContainer>
      {location && (
        <p className="coordinates">
          Pin selected: {location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}
        </p>
      )}
      {message && (
        <p className="form-message" role="status">
          {message}
        </p>
      )}
      <p className="privacy-note">
        Precise location is requested only when you tap the button. Nothing is tracked in the
        background. Map data © OpenStreetMap contributors.
      </p>
    </section>
  );
}
