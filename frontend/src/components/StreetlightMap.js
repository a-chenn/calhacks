import React, { useState, useEffect } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  ZoomControl,
  useMap,
} from "react-leaflet";
import {
  CircularProgress,
  Typography,
  Button,
  Card,
  CardContent,
  Box,
  Chip,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  Alert,
  Divider,
} from "@mui/material";
import { Lightbulb, Route, MyLocation, Directions } from "@mui/icons-material";
import L from "leaflet";
import "./StreetlightMap.css";

// Create custom icons for different types of markers
const createStreetlightIcon = (wattage) => {
  const size = Math.min(8, Math.max(4, parseInt(wattage) / 10)); // Size based on wattage
  const color = parseInt(wattage) > 50 ? "#FFD700" : "#FFA500"; // Gold for bright, orange for dim

  const html = `
    <div style="
      width: ${size}px;
      height: ${size}px;
      background-color: ${color};
      border: 2px solid white;
      border-radius: 50%;
      box-shadow: 0 0 4px rgba(0,0,0,0.3);
      position: relative;
    ">
      <div style="
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        width: 2px;
        height: 2px;
        background-color: white;
        border-radius: 50%;
      "></div>
    </div>
  `;

  return L.divIcon({
    className: "streetlight-icon",
    html: html,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
};

const createRouteIcon = (color) => {
  const html = `
    <div style="
      width: 20px;
      height: 20px;
      background-color: ${color};
      border: 3px solid white;
      border-radius: 50%;
      box-shadow: 0 0 6px rgba(0,0,0,0.4);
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
    </div>
  `;

  return L.divIcon({
    className: "route-icon",
    html: html,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
    popupAnchor: [0, -10],
  });
};

const MapUpdater = ({ startLocation, endLocation, streetlights }) => {
  const map = useMap();

  useEffect(() => {
    if (startLocation && endLocation) {
      const bounds = L.latLngBounds(
        [startLocation.lat, startLocation.lng],
        [endLocation.lat, endLocation.lng]
      );
      if (streetlights && streetlights.length > 0) {
        streetlights.forEach((light) => {
          bounds.extend([light.latitude, light.longitude]);
        });
      }
      map.fitBounds(bounds, { padding: [20, 20] });
    }
  }, [startLocation, endLocation, streetlights, map]);

  return null;
};

const StreetlightMap = ({
  startLocation,
  endLocation,
  onLocationSelect = null,
  onRouteSegmentSelect = null,
  streetlights = [],
  routes = [],
  isLoading = false,
}) => {
  const [selectedRoute, setSelectedRoute] = useState(null);
  const [showStreetlights, setShowStreetlights] = useState(true);
  const [filteredStreetlights, setFilteredStreetlights] = useState([]);
  const [selectedSegment, setSelectedSegment] = useState(null);

  const defaultPosition = [37.8715, -122.273]; // Berkeley center

  // Filter streetlights based on visibility setting
  useEffect(() => {
    if (showStreetlights) {
      setFilteredStreetlights(streetlights.slice(0, 500)); // Limit to 500 for performance
    } else {
      setFilteredStreetlights([]);
    }
  }, [streetlights, showStreetlights]);

  const handleRouteSelect = (route) => {
    setSelectedRoute(route);
    setSelectedSegment(null); // Clear segment selection when route changes
  };

  const handleRouteSegmentClick = (segment, route) => {
    setSelectedSegment(segment);
    if (onRouteSegmentSelect) {
      onRouteSegmentSelect({
        segment,
        route,
        location: {
          lat: segment.lat,
          lng: segment.lng,
        },
      });
    }
  };

  const getRouteColor = (index) => {
    const colors = ["#4285F4", "#34A853", "#FBBC04", "#EA4335"];
    return colors[index % colors.length];
  };

  const startIcon = createRouteIcon("#2ecc71"); // Green for start
  const endIcon = createRouteIcon("#e74c3c"); // Red for end

  return (
    <Box className="streetlight-map-container">
      {/* Map */}
      <Box className="map-wrapper">
        <MapContainer
          center={startLocation || endLocation || defaultPosition}
          zoom={13}
          className="streetlight-map"
          zoomControl={false}
        >
          <MapUpdater
            startLocation={startLocation}
            endLocation={endLocation}
            streetlights={filteredStreetlights}
          />

          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          />
          <ZoomControl position="bottomright" />

          {/* Start Location */}
          {startLocation && (
            <Marker
              position={[startLocation.lat, startLocation.lng]}
              icon={startIcon}
            >
              <Popup>
                <Typography variant="body2" component="p">
                  <strong>Start Location</strong>
                  <br />
                  {startLocation.lat.toFixed(4)}, {startLocation.lng.toFixed(4)}
                </Typography>
              </Popup>
            </Marker>
          )}

          {/* End Location */}
          {endLocation && (
            <Marker
              position={[endLocation.lat, endLocation.lng]}
              icon={endIcon}
            >
              <Popup>
                <Typography variant="body2" component="p">
                  <strong>End Location</strong>
                  <br />
                  {endLocation.lat.toFixed(4)}, {endLocation.lng.toFixed(4)}
                </Typography>
              </Popup>
            </Marker>
          )}

          {/* Streetlights */}
          {filteredStreetlights.map((light, index) => (
            <Marker
              key={index}
              position={[light.latitude, light.longitude]}
              icon={createStreetlightIcon(light.wattage)}
            >
              <Popup>
                <Box sx={{ p: 1 }}>
                  <Typography variant="subtitle2" gutterBottom>
                    <Lightbulb sx={{ mr: 1, verticalAlign: "middle" }} />
                    Streetlight
                  </Typography>
                  <Typography variant="body2">
                    <strong>Address:</strong> {light.address}
                    <br />
                    <strong>Wattage:</strong> {light.wattage}W<br />
                    <strong>Condition:</strong> {light.condition}
                    <br />
                    <strong>Install Date:</strong>{" "}
                    {new Date(light.installdat).toLocaleDateString()}
                  </Typography>
                </Box>
              </Popup>
            </Marker>
          ))}

          {/* Selected Route */}
          {selectedRoute && selectedRoute.path && (
            <>
              <Polyline
                positions={selectedRoute.path.map((point) => [
                  point.lat,
                  point.lng,
                ])}
                color={getRouteColor(routes.indexOf(selectedRoute))}
                weight={4}
                opacity={0.8}
              />

              {/* Clickable Route Segments */}
              {selectedRoute.path.map((point, index) => (
                <Marker
                  key={`segment-${index}`}
                  position={[point.lat, point.lng]}
                  icon={L.divIcon({
                    className: "route-segment-marker",
                    html: `
                      <div style="
                        width: 12px;
                        height: 12px;
                        background-color: ${
                          selectedSegment === point
                            ? "#ff6b6b"
                            : getRouteColor(routes.indexOf(selectedRoute))
                        };
                        border: 2px solid white;
                        border-radius: 50%;
                        box-shadow: 0 0 4px rgba(0,0,0,0.3);
                        cursor: pointer;
                        opacity: ${selectedSegment === point ? "1" : "0.6"};
                        transition: all 0.2s ease;
                      "></div>
                    `,
                    iconSize: [12, 12],
                    iconAnchor: [6, 6],
                  })}
                  eventHandlers={{
                    click: () => handleRouteSegmentClick(point, selectedRoute),
                  }}
                >
                  <Popup>
                    <Box sx={{ p: 1 }}>
                      <Typography variant="subtitle2" gutterBottom>
                        <Route sx={{ mr: 1, verticalAlign: "middle" }} />
                        Route Segment {index + 1}
                      </Typography>
                      <Typography variant="body2">
                        <strong>Route:</strong> {selectedRoute.name}
                        <br />
                        <strong>Position:</strong> {point.lat.toFixed(4)},{" "}
                        {point.lng.toFixed(4)}
                        <br />
                        <strong>Click to provide feedback for this area</strong>
                      </Typography>
                    </Box>
                  </Popup>
                </Marker>
              ))}
            </>
          )}
        </MapContainer>

        {isLoading && (
          <Box className="loading-overlay">
            <CircularProgress />
            <Typography variant="body2" sx={{ mt: 1 }}>
              Finding best routes...
            </Typography>
          </Box>
        )}
      </Box>

      {/* Route Selection Panel */}
      {routes.length > 0 && (
        <Card className="route-panel">
          <CardContent>
            <Typography variant="h6" gutterBottom>
              <Route sx={{ mr: 1, verticalAlign: "middle" }} />
              Route Options
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Choose the route with the most streetlights, then click on route
              segments to provide feedback
            </Typography>

            {selectedSegment && (
              <Alert severity="info" sx={{ mb: 2 }}>
                <Typography variant="body2">
                  <strong>Selected Segment:</strong> Route{" "}
                  {routes.indexOf(selectedRoute) + 1}, Position{" "}
                  {selectedRoute.path.indexOf(selectedSegment) + 1} of{" "}
                  {selectedRoute.path.length}
                </Typography>
              </Alert>
            )}

            <List>
              {routes.map((route, index) => (
                <ListItem
                  key={index}
                  button
                  onClick={() => handleRouteSelect(route)}
                  selected={selectedRoute === route}
                  sx={{
                    borderRadius: 1,
                    mb: 1,
                    border:
                      selectedRoute === route
                        ? "2px solid #1976d2"
                        : "1px solid #e0e0e0",
                  }}
                >
                  <ListItemIcon>
                    <Box
                      sx={{
                        width: 20,
                        height: 20,
                        borderRadius: "50%",
                        backgroundColor: getRouteColor(index),
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: "white",
                        fontSize: "12px",
                        fontWeight: "bold",
                      }}
                    >
                      {index + 1}
                    </Box>
                  </ListItemIcon>
                  <ListItemText
                    primary={route.name}
                    secondary={
                      <Box>
                        <Typography variant="body2" color="text.secondary">
                          {route.description}
                        </Typography>
                        <Box sx={{ mt: 1, display: "flex", gap: 1 }}>
                          <Chip
                            icon={<Lightbulb />}
                            label={`${route.streetlights} lights`}
                            size="small"
                            color="primary"
                            variant="outlined"
                          />
                          <Chip
                            label={`Score: ${route.score.toFixed(1)}`}
                            size="small"
                            color="secondary"
                            variant="outlined"
                          />
                        </Box>
                      </Box>
                    }
                  />
                </ListItem>
              ))}
            </List>
          </CardContent>
        </Card>
      )}

      {/* Streetlight Info Panel */}
      {streetlights.length > 0 && (
        <Card className="streetlight-panel">
          <CardContent>
            <Box
              sx={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                mb: 2,
              }}
            >
              <Typography variant="h6">
                <Lightbulb sx={{ mr: 1, verticalAlign: "middle" }} />
                Streetlights Found
              </Typography>
              <Button
                size="small"
                variant={showStreetlights ? "contained" : "outlined"}
                onClick={() => setShowStreetlights(!showStreetlights)}
              >
                {showStreetlights ? "Hide" : "Show"} ({streetlights.length})
              </Button>
            </Box>

            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              {streetlights.length} streetlights in the area
            </Typography>

            <Box sx={{ maxHeight: 200, overflowY: "auto" }}>
              {streetlights.slice(0, 10).map((light, index) => (
                <Box
                  key={index}
                  sx={{ mb: 1, p: 1, bgcolor: "grey.50", borderRadius: 1 }}
                >
                  <Typography variant="body2" fontWeight="medium">
                    {light.address}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {light.wattage}W • {light.condition}
                  </Typography>
                </Box>
              ))}
              {streetlights.length > 10 && (
                <Typography variant="caption" color="text.secondary">
                  ... and {streetlights.length - 10} more
                </Typography>
              )}
            </Box>
          </CardContent>
        </Card>
      )}
    </Box>
  );
};

export default StreetlightMap;
