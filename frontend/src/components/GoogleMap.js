import React, { useState, useEffect, useRef } from 'react';
import { Wrapper, Status } from '@googlemaps/react-wrapper';
import { 
  Box, 
  Button, 
  Card, 
  CardContent, 
  Typography, 
  CircularProgress,
  Chip,
  Alert,
  Divider,
  List,
  ListItem,
  ListItemText,
  ListItemIcon
} from '@mui/material';
import {
  DirectionsIcon,
  LightbulbIcon,
  RouteIcon,
  MyLocationIcon
} from '@mui/icons-material';
import './GoogleMap.css';

// Google Maps API configuration
const GOOGLE_MAPS_API_KEY = process.env.REACT_APP_GOOGLE_MAPS_API_KEY || 'YOUR_GOOGLE_MAPS_API_KEY';

// Backend API base URL
const API_BASE_URL = 'http://localhost:3001';

const render = (status) => {
  switch (status) {
    case Status.LOADING:
      return <CircularProgress />;
    case Status.FAILURE:
      return <Alert severity="error">Error loading Google Maps</Alert>;
    default:
      return null;
  }
};

const GoogleMapComponent = ({ 
  startLocation, 
  endLocation, 
  onLocationSelect,
  streetlights = [],
  routes = [],
  isLoading = false 
}) => {
  const mapRef = useRef(null);
  const [map, setMap] = useState(null);
  const [directionsService, setDirectionsService] = useState(null);
  const [directionsRenderer, setDirectionsRenderer] = useState(null);
  const [selectedRoute, setSelectedRoute] = useState(null);
  const [streetlightMarkers, setStreetlightMarkers] = useState([]);

  // Initialize map
  useEffect(() => {
    if (mapRef.current && !map) {
      const newMap = new window.google.maps.Map(mapRef.current, {
        center: { lat: 37.8715, lng: -122.273 }, // Berkeley center
        zoom: 13,
        mapTypeId: 'roadmap',
        styles: [
          {
            featureType: 'poi',
            elementType: 'labels',
            stylers: [{ visibility: 'off' }]
          }
        ]
      });

      const newDirectionsService = new window.google.maps.DirectionsService();
      const newDirectionsRenderer = new window.google.maps.DirectionsRenderer({
        draggable: false,
        suppressMarkers: true
      });

      setMap(newMap);
      setDirectionsService(newDirectionsService);
      setDirectionsRenderer(newDirectionsRenderer);
      newDirectionsRenderer.setMap(newMap);
    }
  }, [map]);

  // Update map when locations change
  useEffect(() => {
    if (map && startLocation && endLocation) {
      const bounds = new window.google.maps.LatLngBounds();
      bounds.extend(startLocation);
      bounds.extend(endLocation);
      map.fitBounds(bounds);
    }
  }, [map, startLocation, endLocation]);

  // Display streetlights on map
  useEffect(() => {
    if (map && streetlights.length > 0) {
      // Clear existing markers
      streetlightMarkers.forEach(marker => marker.setMap(null));
      
      const newMarkers = streetlights.map(light => {
        const marker = new window.google.maps.Marker({
          position: { lat: parseFloat(light.latitude), lng: parseFloat(light.longitude) },
          map: map,
          icon: {
            path: window.google.maps.SymbolPath.CIRCLE,
            scale: 4,
            fillColor: '#FFD700', // Gold color for streetlights
            fillOpacity: 0.8,
            strokeColor: '#FFA500',
            strokeWeight: 2
          },
          title: `${light.address} - ${light.wattage}W`
        });

        const infoWindow = new window.google.maps.InfoWindow({
          content: `
            <div style="padding: 8px;">
              <h4>Streetlight</h4>
              <p><strong>Address:</strong> ${light.address}</p>
              <p><strong>Wattage:</strong> ${light.wattage}W</p>
              <p><strong>Condition:</strong> ${light.condition}</p>
              <p><strong>Install Date:</strong> ${new Date(light.installdat).toLocaleDateString()}</p>
            </div>
          `
        });

        marker.addListener('click', () => {
          infoWindow.open(map, marker);
        });

        return marker;
      });

      setStreetlightMarkers(newMarkers);
    }
  }, [map, streetlights]);

  // Display routes on map
  useEffect(() => {
    if (map && directionsService && directionsRenderer && routes.length > 0) {
      // Clear existing routes
      directionsRenderer.setDirections({ routes: [] });
      
      if (selectedRoute && selectedRoute.path) {
        const waypoints = selectedRoute.path.slice(1, -1).map(point => ({
          location: new window.google.maps.LatLng(point.lat, point.lng),
          stopover: false
        }));

        directionsService.route({
          origin: new window.google.maps.LatLng(startLocation.lat, startLocation.lng),
          destination: new window.google.maps.LatLng(endLocation.lat, endLocation.lng),
          waypoints: waypoints,
          travelMode: window.google.maps.TravelMode.WALKING,
          optimizeWaypoints: false
        }, (result, status) => {
          if (status === 'OK') {
            directionsRenderer.setDirections(result);
          }
        });
      }
    }
  }, [map, directionsService, directionsRenderer, routes, selectedRoute, startLocation, endLocation]);

  const handleRouteSelect = (route) => {
    setSelectedRoute(route);
  };

  const getRouteColor = (index) => {
    const colors = ['#4285F4', '#34A853', '#FBBC04', '#EA4335'];
    return colors[index % colors.length];
  };

  return (
    <Box className="google-map-container">
      <Box className="map-wrapper">
        <div ref={mapRef} className="google-map" />
        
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
              Route Options
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Choose the route with the most streetlights
            </Typography>
            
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
                    border: selectedRoute === route ? '2px solid #1976d2' : '1px solid #e0e0e0'
                  }}
                >
                  <ListItemIcon>
                    <Box
                      sx={{
                        width: 20,
                        height: 20,
                        borderRadius: '50%',
                        backgroundColor: getRouteColor(index),
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'white',
                        fontSize: '12px',
                        fontWeight: 'bold'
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
                        <Box sx={{ mt: 1, display: 'flex', gap: 1 }}>
                          <Chip 
                            icon={<LightbulbIcon />}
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
            <Typography variant="h6" gutterBottom>
              Streetlights Found
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              {streetlights.length} streetlights in the area
            </Typography>
            
            <Box sx={{ maxHeight: 200, overflowY: 'auto' }}>
              {streetlights.slice(0, 10).map((light, index) => (
                <Box key={index} sx={{ mb: 1, p: 1, bgcolor: 'grey.50', borderRadius: 1 }}>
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

const GoogleMap = ({ startLocation, endLocation, onLocationSelect }) => {
  const [streetlights, setStreetlights] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  // Fetch streetlight data and calculate routes
  useEffect(() => {
    if (startLocation && endLocation) {
      fetchBestPath();
    }
  }, [startLocation, endLocation]);

  const fetchBestPath = async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      const response = await fetch(`${API_BASE_URL}/api/streetlights/best-path`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          startLat: startLocation.lat,
          startLng: startLocation.lng,
          endLat: endLocation.lat,
          endLng: endLocation.lng,
          maxRoutes: 3
        })
      });

      if (!response.ok) {
        throw new Error('Failed to fetch route data');
      }

      const data = await response.json();
      setRoutes(data.routes || []);
      
      // Also fetch nearby streetlights for visualization
      const nearbyResponse = await fetch(
        `${API_BASE_URL}/api/streetlights/nearby?lat=${startLocation.lat}&lng=${startLocation.lng}&radius=0.02`
      );
      
      if (nearbyResponse.ok) {
        const nearbyData = await nearbyResponse.json();
        setStreetlights(nearbyData.data || []);
      }
      
    } catch (err) {
      setError(err.message);
      console.error('Error fetching path data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Wrapper apiKey={GOOGLE_MAPS_API_KEY} render={render}>
      <GoogleMapComponent
        startLocation={startLocation}
        endLocation={endLocation}
        onLocationSelect={onLocationSelect}
        streetlights={streetlights}
        routes={routes}
        isLoading={isLoading}
      />
      {error && (
        <Alert severity="error" sx={{ mt: 2 }}>
          {error}
        </Alert>
      )}
    </Wrapper>
  );
};

export default GoogleMap;
