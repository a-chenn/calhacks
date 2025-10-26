import React, { useState, useEffect } from 'react';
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
  Divider
} from "@mui/material";
import {
  Lightbulb,
  Route,
  MyLocation,
  Directions
} from "@mui/icons-material";
import L from "leaflet";
import "./StreetlightMap.css";

// Create custom icons
const createStreetlightIcon = (wattage) => {
  const size = Math.max(8, Math.min(20, parseInt(wattage) / 10));
  const color = parseInt(wattage) > 100 ? '#ffeb3b' : parseInt(wattage) > 50 ? '#ffc107' : '#ff9800';
  
  return L.divIcon({
    className: 'streetlight-marker',
    html: `<div style="
      width: ${size}px;
      height: ${size}px;
      background-color: ${color};
      border-radius: 50%;
      border: 2px solid white;
      box-shadow: 0 2px 4px rgba(0,0,0,0.3);
    "></div>`,
    iconSize: [size, size],
    iconAnchor: [size/2, size/2]
  });
};

const createRouteIcon = (color) => {
  return L.divIcon({
    className: 'route-marker',
    html: `<div style="
      width: 20px;
      height: 20px;
      background-color: ${color};
      border-radius: 50%;
      border: 3px solid white;
      box-shadow: 0 2px 6px rgba(0,0,0,0.4);
    "></div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10]
  });
};

// Component to update map when props change
const MapUpdater = ({ startLocation, endLocation, streetlights, routes }) => {
  const map = useMap();

  useEffect(() => {
    if (startLocation || endLocation) {
      const bounds = [];
      if (startLocation) bounds.push([startLocation.lat, startLocation.lng]);
      if (endLocation) bounds.push([endLocation.lat, endLocation.lng]);
      
      if (bounds.length > 0) {
        map.fitBounds(bounds, { padding: [20, 20] });
      }
    }
  }, [map, startLocation, endLocation]);

  return null;
};

const StreetlightMap = ({
  startLocation,
  endLocation,
  onLocationSelect = null,
  streetlights = [],
  routes = [],
  isLoading = false
}) => {
  const [selectedRoute, setSelectedRoute] = useState(null);
  const [showStreetlights, setShowStreetlights] = useState(true);
  const [filteredStreetlights, setFilteredStreetlights] = useState([]);

  const defaultPosition = [37.8715, -122.273]; // Berkeley center

  useEffect(() => {
    if (showStreetlights) {
      setFilteredStreetlights(streetlights.slice(0, 500)); // Limit to 500 for performance
    } else {
      setFilteredStreetlights([]);
    }
  }, [streetlights, showStreetlights]);

  const handleRouteSelect = (route) => {
    setSelectedRoute(route);
  };

  const getRouteColor = (route, index) => {
    // Color-code routes based on safety score
    if (route.safetyScore !== undefined) {
      if (route.safetyScore >= 8) return '#2ecc71'; // Green - Very Safe
      if (route.safetyScore >= 6) return '#f39c12'; // Orange - Safe
      if (route.safetyScore >= 4) return '#e67e22'; // Dark Orange - Moderate
      if (route.safetyScore >= 2) return '#e74c3c'; // Red - Less Safe
      return '#8e44ad'; // Purple - Least Safe
    }
    
    // Fallback to original colors if no safety score
    const colors = ['#4285F4', '#34A853', '#FBBC04', '#EA4335'];
    return colors[index % colors.length];
  };

  const getSafetyLabel = (safetyScore) => {
    if (safetyScore >= 8) return 'Very Safe';
    if (safetyScore >= 6) return 'Safe';
    if (safetyScore >= 4) return 'Moderate';
    if (safetyScore >= 2) return 'Less Safe';
    return 'Least Safe';
  };

  const getSafetyColor = (safetyScore) => {
    if (safetyScore >= 8) return 'success';
    if (safetyScore >= 6) return 'warning';
    if (safetyScore >= 4) return 'info';
    if (safetyScore >= 2) return 'error';
    return 'secondary';
  };

  // Decode Google Maps polyline
  const decodePolyline = (encoded) => {
    if (!encoded) return [];
    
    const poly = [];
    let index = 0;
    const len = encoded.length;
    let lat = 0;
    let lng = 0;

    while (index < len) {
      let b, shift = 0, result = 0;
      do {
        b = encoded.charCodeAt(index++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);
      const dlat = ((result & 1) ? ~(result >> 1) : (result >> 1));
      lat += dlat;

      shift = 0;
      result = 0;
      do {
        b = encoded.charCodeAt(index++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);
      const dlng = ((result & 1) ? ~(result >> 1) : (result >> 1));
      lng += dlng;

      poly.push([lat / 1e5, lng / 1e5]);
    }
    return poly;
  };

  const startIcon = createRouteIcon('#2ecc71'); // Green for start
  const endIcon = createRouteIcon('#e74c3c'); // Red for end

  return (
    <Box className="streetlight-map-container">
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
            routes={routes}
          />
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          />
          <ZoomControl position="bottomright" />

          {/* Start and End Markers */}
          {startLocation && (
            <Marker position={[startLocation.lat, startLocation.lng]} icon={startIcon}>
              <Popup>
                <Typography variant="subtitle2" color="primary">
                  <MyLocation sx={{ mr: 1, verticalAlign: 'middle' }} />
                  Start Location
                </Typography>
                <Typography variant="body2">
                  {startLocation.address || `${startLocation.lat.toFixed(6)}, ${startLocation.lng.toFixed(6)}`}
                </Typography>
              </Popup>
            </Marker>
          )}

          {endLocation && (
            <Marker position={[endLocation.lat, endLocation.lng]} icon={endIcon}>
              <Popup>
                <Typography variant="subtitle2" color="error">
                  <Directions sx={{ mr: 1, verticalAlign: 'middle' }} />
                  End Location
                </Typography>
                <Typography variant="body2">
                  {endLocation.address || `${endLocation.lat.toFixed(6)}, ${endLocation.lng.toFixed(6)}`}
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
                <Typography variant="subtitle2">
                  <Lightbulb sx={{ mr: 1, verticalAlign: 'middle' }} />
                  Streetlight
                </Typography>
                <Typography variant="body2">
                  <strong>Wattage:</strong> {light.wattage}W<br/>
                  <strong>Address:</strong> {light.address}<br/>
                  <strong>Street:</strong> {light.streetname}
                </Typography>
              </Popup>
            </Marker>
          ))}

          {/* Google Maps Routes */}
          {routes.map((route, index) => {
            if (route.polyline) {
              const decodedPath = decodePolyline(route.polyline);
              return (
                <Polyline
                  key={index}
                  positions={decodedPath}
                  color={getRouteColor(route, index)}
                  weight={4}
                  opacity={0.8}
                />
              );
            }
            return null;
          })}
        </MapContainer>

        {isLoading && (
          <Box className="loading-overlay">
            <CircularProgress />
            <Typography variant="body2" sx={{ mt: 1 }}>Finding street routes...</Typography>
          </Box>
        )}
      </Box>

      {/* Route Options Panel */}
      {routes.length > 0 && (
        <Card className="route-panel">
          <CardContent>
            <Typography variant="h6" gutterBottom>
              <Route sx={{ mr: 1, verticalAlign: 'middle' }} />
              Street Routes
            </Typography>
            <List>
              {routes.map((route, index) => (
                <ListItem
                  key={index}
                  button
                  onClick={() => handleRouteSelect(route)}
                  selected={selectedRoute === route}
                  sx={{ mb: 1, borderRadius: 1 }}
                >
                  <ListItemIcon>
                    <Box
                      sx={{
                        width: 20,
                        height: 20,
                        backgroundColor: getRouteColor(route, index),
                        borderRadius: '50%',
                        border: '2px solid white',
                        boxShadow: '0 2px 4px rgba(0,0,0,0.3)'
                      }}
                    />
                  </ListItemIcon>
                  <ListItemText
                    primary={route.name}
                    secondary={
                      <Box>
                        <Typography variant="body2" color="text.secondary">
                          {route.description}
                        </Typography>
                        <Box sx={{ display: 'flex', gap: 1, mt: 0.5 }}>
                          <Chip
                            label={route.distance}
                            size="small"
                            color="primary"
                            variant="outlined"
                          />
                          <Chip
                            label={route.duration}
                            size="small"
                            color="secondary"
                            variant="outlined"
                          />
                          {route.safetyScore !== undefined && (
                            <Chip
                              label={`Safety: ${route.safetyScore}/10`}
                              size="small"
                              color={getSafetyColor(route.safetyScore)}
                              variant="filled"
                            />
                          )}
                          {route.streetlights !== undefined && (
                            <Chip
                              icon={<Lightbulb />}
                              label={`${route.streetlights} lights`}
                              size="small"
                              color="default"
                              variant="outlined"
                            />
                          )}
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

      {/* Streetlights Panel */}
      {streetlights.length > 0 && (
        <Card className="streetlight-panel">
          <CardContent>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="h6">
                <Lightbulb sx={{ mr: 1, verticalAlign: 'middle' }} />
                Streetlights Found
              </Typography>
              <Button 
                size="small" 
                variant={showStreetlights ? "contained" : "outlined"} 
                onClick={() => setShowStreetlights(!showStreetlights)}
              >
                {showStreetlights ? 'Hide' : 'Show'} ({streetlights.length})
              </Button>
            </Box>
            <Box sx={{ maxHeight: 200, overflowY: 'auto' }}>
              <Typography variant="body2" color="text.secondary">
                Streetlights are sized by wattage and colored by brightness. 
                Larger, brighter lights indicate better illumination.
              </Typography>
            </Box>
          </CardContent>
        </Card>
      )}
    </Box>
  );
};

export default StreetlightMap;
