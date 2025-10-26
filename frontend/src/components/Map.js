import React, { useState, useEffect } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  ZoomControl,
  useMap,
} from "react-leaflet";
import { CircularProgress, Typography, Button } from "@mui/material";
import MyLocationIcon from "@mui/icons-material/MyLocation";
import L from "leaflet";
import "./Map.css";

const createCustomIcon = (color, type = "circle") => {
  const size = type === "pin" ? 36 : 24;
  const html =
    type === "pin"
      ? `<div style="
        width: ${size}px;
        height: ${size}px;
        position: relative;
      ">
        <div style="
          position: absolute;
          bottom: 0;
          left: 50%;
          transform: translateX(-50%);
          width: 20px;
          height: 20px;
          background-color: ${color};
          border: 3px solid white;
          border-radius: 50% 50% 50% 0;
          transform-origin: center;
          transform: translateX(-50%) rotate(-45deg);
          box-shadow: 0 0 4px rgba(0,0,0,0.3);
        "></div>
        <div style="
          position: absolute;
          bottom: 8px;
          left: 50%;
          transform: translateX(-50%);
          width: 8px;
          height: 8px;
          background-color: white;
          border-radius: 50%;
        "></div>
      </div>`
      : `<div style="
        width: ${size}px;
        height: ${size}px;
        background-color: ${color};
        border: 3px solid white;
        border-radius: 50%;
        box-shadow: 0 0 4px rgba(0,0,0,0.3);
        position: relative;
      ">
        <div style="
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          width: 6px;
          height: 6px;
          background-color: white;
          border-radius: 50%;
        "></div>
      </div>`;

  return L.divIcon({
    className: "custom-icon",
    html: html,
    iconSize: [size, size],
    iconAnchor: [size / 2, type === "pin" ? size : size / 2],
    popupAnchor: [0, type === "pin" ? -size : -size / 2],
  });
};

const MapUpdater = ({ location, currentLocation }) => {
  const map = useMap();

  useEffect(() => {
    if (location) {
      map.flyTo([location.lat, location.lng], 13);
    } else if (currentLocation) {
      map.flyTo([currentLocation.lat, currentLocation.lng], 13);
    }
  }, [location, currentLocation, map]);

  return null;
};

const Map = ({ location, isLoading }) => {
  const defaultPosition = [37.8715, -122.273];
  const mapClassName = `map ${isLoading ? "loading" : ""}`;
  const [currentLocation, setCurrentLocation] = useState(null);
  const [locationError, setLocationError] = useState(null);
  const [isRequestingLocation, setIsRequestingLocation] = useState(false);
  const [route, setRoute] = useState(null);
  const [routeDistance, setRouteDistance] = useState(null);

  const requestLocation = () => {
    setIsRequestingLocation(true);
    setLocationError(null);

    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setCurrentLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          });
          setLocationError(null);
          setIsRequestingLocation(false);
        },
        (error) => {
          let errorMessage = "Could not get your current location. ";
          switch (error.code) {
            case error.PERMISSION_DENIED:
              errorMessage +=
                "Please enable location access in your browser settings.";
              break;
            case error.POSITION_UNAVAILABLE:
              errorMessage += "Location information is unavailable.";
              break;
            case error.TIMEOUT:
              errorMessage += "Location request timed out.";
              break;
            default:
              errorMessage += "An unknown error occurred.";
          }
          setLocationError(errorMessage);
          setIsRequestingLocation(false);
          console.error("Error getting location:", error);
        },
        {
          enableHighAccuracy: true,
          timeout: 5000,
          maximumAge: 0,
        }
      );
    } else {
      setLocationError("Geolocation is not supported by your browser.");
      setIsRequestingLocation(false);
    }
  };

  useEffect(() => {
    requestLocation();
  }, []);

  const selectedLocationIcon = createCustomIcon("#3498db", "pin");
  const currentLocationIcon = createCustomIcon("#2ecc71", "circle");

  return (
    <div className="map-container">
      {isLoading && (
        <div className="loading-overlay">
          <CircularProgress />
        </div>
      )}

      <Button
        variant="contained"
        color="primary"
        startIcon={<MyLocationIcon />}
        onClick={requestLocation}
        disabled={isRequestingLocation}
        className="location-button"
      >
        {isRequestingLocation ? "Getting Location..." : "Get My Location"}
      </Button>

      <MapContainer
        center={currentLocation || location || defaultPosition}
        zoom={13}
        className={mapClassName}
        zoomControl={false}
      >
        <MapUpdater location={location} currentLocation={currentLocation} />
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />
        <ZoomControl position="bottomright" />

        {currentLocation && (
          <Marker
            position={[currentLocation.lat, currentLocation.lng]}
            icon={currentLocationIcon}
          >
            <Popup>
              <Typography variant="body2" component="p">
                Your Current Location
              </Typography>
            </Popup>
          </Marker>
        )}

        {location && (
          <Marker
            position={[location.lat, location.lng]}
            icon={selectedLocationIcon}
          >
            <Popup>
              <Typography variant="body2" component="p">
                Selected Location
              </Typography>
            </Popup>
          </Marker>
        )}
      </MapContainer>

      {locationError && (
        <div className="error-message">
          <Typography color="error" variant="body2">
            {locationError}
          </Typography>
        </div>
      )}
    </div>
  );
};

export default Map;
