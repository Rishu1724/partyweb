import { useEffect, useRef, useState } from "react";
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

function PinSelector({ position, initialLocation, onChange }) {
  const map = useMap();
  useEffect(() => {
    const center = position || initialLocation;
    if (center) map.flyTo([center.latitude, center.longitude], Math.max(map.getZoom(), 15));
  }, [map, position, initialLocation]);
  useMapEvents({
    click(event) {
      onChange({ latitude: event.latlng.lat, longitude: event.latlng.lng });
    },
  });
  return position ? (
    <Marker position={[position.latitude, position.longitude]} icon={markerIcon} />
  ) : null;
}

let googleMapsLoader;

function loadGoogleMaps() {
  if (window.google?.maps) return Promise.resolve(window.google.maps);
  if (googleMapsLoader) return googleMapsLoader;
  const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
  if (!key) return Promise.reject(new Error("Google Maps key is not configured."));
  googleMapsLoader = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly`;
    script.async = true;
    script.onload = () => {
      if (window.google?.maps) resolve(window.google.maps);
      else reject(new Error("Google Maps could not be initialized."));
    };
    script.onerror = () => reject(new Error("Google Maps could not be loaded."));
    document.head.appendChild(script);
  });
  return googleMapsLoader;
}

function GoogleMapPicker({ location, initialLocation, onChange, onError }) {
  const elementRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const onChangeRef = useRef(onChange);
  const onErrorRef = useRef(onError);
  const locationRef = useRef(location);
  const initialLocationRef = useRef(initialLocation);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    onChangeRef.current = onChange;
    onErrorRef.current = onError;
    locationRef.current = location;
    initialLocationRef.current = initialLocation;
  }, [location, initialLocation, onChange, onError]);

  useEffect(() => {
    let active = true;
    let clickListener;
    loadGoogleMaps()
      .then((maps) => {
        if (!active || !elementRef.current) return;
        const selectedLocation = locationRef.current || initialLocationRef.current;
        const center = selectedLocation
          ? { lat: selectedLocation.latitude, lng: selectedLocation.longitude }
          : { lat: 12.9716, lng: 77.5946 };
        const map = new maps.Map(elementRef.current, {
          center,
          zoom: selectedLocation ? 16 : 11,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
        });
        const marker = selectedLocation
          ? new maps.Marker({ map, position: center, draggable: true })
          : new maps.Marker({ map, draggable: true });
        mapRef.current = map;
        markerRef.current = marker;
        marker.addListener("dragend", (event) => {
          onChangeRef.current({ latitude: event.latLng.lat(), longitude: event.latLng.lng() });
        });
        clickListener = map.addListener("click", (event) => {
          const point = { lat: event.latLng.lat(), lng: event.latLng.lng() };
          marker.setPosition(point);
          onChangeRef.current({ latitude: point.lat, longitude: point.lng });
        });
      })
      .catch((error) => {
        if (!active) return;
        setFailed(true);
        onErrorRef.current(error.message);
      });
    return () => {
      active = false;
      clickListener?.remove();
    };
  }, []);

  useEffect(() => {
    const selectedLocation = location || initialLocation;
    if (!selectedLocation || !mapRef.current || !markerRef.current) return;
    const point = { lat: selectedLocation.latitude, lng: selectedLocation.longitude };
    markerRef.current.setPosition(point);
    mapRef.current.panTo(point);
    if (location) mapRef.current.setZoom(Math.max(mapRef.current.getZoom(), 15));
  }, [location, initialLocation]);

  if (failed)
    return (
      <MapContainer
        center={
          location || initialLocation
            ? [(location || initialLocation).latitude, (location || initialLocation).longitude]
            : [12.9716, 77.5946]
        }
        key={
          initialLocation
            ? `${initialLocation.latitude},${initialLocation.longitude}`
            : "default-location"
        }
        zoom={location || initialLocation ? 16 : 11}
        scrollWheelZoom={false}
        className="location-map"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <PinSelector position={location} initialLocation={initialLocation} onChange={onChange} />
      </MapContainer>
    );
  return <div className="location-map google-location-map" ref={elementRef} />;
}

export function LocationPinPicker({
  location,
  initialLocation,
  onLocationChange,
  title = "Delivery location",
  description = "Capture your location now or choose the delivery pin on the map.",
}) {
  const [message, setMessage] = useState("");
  const hasGoogleMapsKey = Boolean(import.meta.env.VITE_GOOGLE_MAPS_API_KEY);

  function useCurrentLocation() {
    setMessage("");
    if (!navigator.geolocation) {
      setMessage("Location is not supported by this browser. Select your delivery pin on the map.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        onLocationChange({
          latitude: coords.latitude,
          longitude: coords.longitude,
          source: "gps",
        });
        setMessage("Current location captured. You can move the pin to adjust the delivery point.");
      },
      (error) => {
        const messages = {
          1: "Location permission was denied. Select your delivery pin on the map instead.",
          2: "Your location could not be determined. Try again or select the pin on the map.",
          3: "Location request timed out. Try again or select the pin on the map.",
        };
        setMessage(
          messages[error.code] || "Could not get your location. Select the pin on the map.",
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }

  function selectManualLocation(nextLocation) {
    onLocationChange({ ...nextLocation, source: "manual" });
  }

  const mapCenter = location || initialLocation;
  return (
    <>
      <div className="field-heading">
        <div>
          <label>
            {title} <span className="required">*</span>
          </label>
          <p>{description}</p>
        </div>
        <button
          type="button"
          className="button button-outline button-small"
          onClick={useCurrentLocation}
        >
          <Crosshair size={16} /> Use my current location
        </button>
      </div>
      <div className="map-label">
        <MapPin size={16} />{" "}
        {location ? "Tap the map to move the delivery pin" : "Choose the delivery pin on the map"}
      </div>
      {hasGoogleMapsKey ? (
        <GoogleMapPicker
          location={location}
          initialLocation={initialLocation}
          onChange={selectManualLocation}
          onError={setMessage}
        />
      ) : (
        <MapContainer
          center={mapCenter ? [mapCenter.latitude, mapCenter.longitude] : [12.9716, 77.5946]}
          key={
            initialLocation
              ? `${initialLocation.latitude},${initialLocation.longitude}`
              : "default-location"
          }
          zoom={mapCenter ? 16 : 11}
          scrollWheelZoom={false}
          className="location-map"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <PinSelector
            position={location}
            initialLocation={initialLocation}
            onChange={selectManualLocation}
          />
        </MapContainer>
      )}
      {location && (
        <p className="coordinates">
          Pin confirmed ({location.source === "gps" ? "GPS" : "map"}):{" "}
          {location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}
        </p>
      )}
      {message && (
        <p className="form-message" role="status">
          {message}
        </p>
      )}
      <p className="privacy-note">
        The location is captured once for this delivery only. It is not tracked in the background.{" "}
        {hasGoogleMapsKey ? "Map data © Google." : "Map data © OpenStreetMap contributors."}
      </p>
    </>
  );
}

export default function LocationPicker({
  address,
  onAddressChange,
  location,
  onLocationChange,
  serviceAreaLabel = "Kumaraswamy Layout",
  serviceablePostalCodes = ["560078"],
}) {
  return (
    <section className="location-section">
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
          maxLength={6}
          autoComplete="postal-code"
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
      <p className="privacy-note">
        Delivery is currently available only in {serviceAreaLabel} (PIN code
        {serviceablePostalCodes.length === 1 ? "" : "s"} {serviceablePostalCodes.join(", ")}).
      </p>
      <LocationPinPicker location={location} onLocationChange={onLocationChange} />
    </section>
  );
}
