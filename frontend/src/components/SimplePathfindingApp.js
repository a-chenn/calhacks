import React, { useState, useEffect } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Button,
  Grid,
  Alert,
  CircularProgress,
  Chip,
  Paper,
  Divider,
  List,
  ListItem,
  ListItemIcon,
  ListItemText
} from '@mui/material';
import {
  Search,
  MyLocation,
  Route,
  Directions,
  Phone,
  Lightbulb
} from '@mui/icons-material';
import GoogleMap from './GoogleMap';
import AddressInput from './AddressInput';

const SimplePathfindingApp = () => {
  console.log('🎯 SimplePathfindingApp component rendered');
  
  const [startLocation, setStartLocation] = useState(null);
  const [endLocation, setEndLocation] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [routeData, setRouteData] = useState(null);
  const [streetlights, setStreetlights] = useState([]);
  const [streetRoutes, setStreetRoutes] = useState([]);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState(null);
  const [isRequestingLocation, setIsRequestingLocation] = useState(false);
  const [locationError, setLocationError] = useState(null);

  // Sample Berkeley locations for quick testing
  const sampleLocations = [
    { name: 'UC Berkeley', lat: 37.8719, lng: -122.2585 },
    { name: 'Downtown Berkeley', lat: 37.8703, lng: -122.2708 },
    { name: 'Berkeley Marina', lat: 37.8666, lng: -122.3171 },
    { name: 'Elmwood District', lat: 37.8765, lng: -122.2604 },
    { name: 'Telegraph Ave', lat: 37.8685, lng: -122.2595 },
    { name: 'Shattuck Ave', lat: 37.8703, lng: -122.2708 }
  ];

  const handleAddressSubmit = ({ start, end }) => {
    setStartLocation({ lat: start.lat, lng: start.lng });
    setEndLocation({ lat: end.lat, lng: end.lng });
    setError(null);
    
    // Automatically trigger pathfinding
    handleFindPath({ start, end });
  };

  const handlePresetLocationClick = (location, type) => {
    if (type === 'start') {
      setStartLocation(location);
    } else {
      setEndLocation(location);
    }
    setError(null);
  };

  const handleEmergencyCall = () => {
    // Call 911
    window.location.href = 'tel:911';
  };

  const handleFindPath = async (locations = null) => {
    console.log('🚀 handleFindPath called with:', locations);
    const start = locations?.start || startLocation;
    const end = locations?.end || endLocation;
    
    if (!start || !end) {
      setError('Please select both start and end locations');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      console.log('📡 Making API calls...');
      // Get both streetlight pathfinding and Google Maps directions
      const [pathResponse, directionsResponse] = await Promise.all([
        // Fetch pathfinding data
        fetch('http://localhost:3001/api/streetlights/best-path', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            startLat: start.lat,
            startLng: start.lng,
            endLat: end.lat,
            endLng: end.lng,
            maxRoutes: 3
          })
        }),
        // Get Google Maps directions for street-level routing
        (() => {
          console.log('Making directions request with coordinates:', {
            startLat: start.lat, startLng: start.lng, 
            endLat: end.lat, endLng: end.lng
          });
          return fetch('http://localhost:3001/api/directions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              startLat: start.lat,
              startLng: start.lng,
              endLat: end.lat,
              endLng: end.lng
            }),
          });
        })()
      ]);

      if (!pathResponse.ok) {
        const errorText = await pathResponse.text();
        console.error('❌ Streetlights API failed:', pathResponse.status, errorText);
        throw new Error(`Failed to find path: ${pathResponse.status}`);
      }

      const pathData = await pathResponse.json();
      setRouteData(pathData);
      
      console.log('Pathfinding API response:', pathData);
      console.log('StreetScores:', pathData.streetScores);
      if (pathData.streetScores && pathData.streetScores.length > 0) {
        console.log('First street score:', pathData.streetScores[0]);
        console.log('Lights in first street:', pathData.streetScores[0].lights?.length || 0);
      }

          // Extract streetlights from the pathfinding response
          // The pathfinding API includes streetlights in streetScores[].lights
          const allStreetlights = [];
          if (pathData.streetScores && pathData.streetScores.length > 0) {
            // Get streetlights from ALL streets, not just the first one
            pathData.streetScores.forEach((street, index) => {
              if (street.lights && street.lights.length > 0) {
                console.log(`Street ${index + 1} (${street.street}): ${street.lights.length} lights`);
                allStreetlights.push(...street.lights);
              }
            });
          }
          console.log('Setting streetlights:', allStreetlights.length, 'lights from', pathData.streetScores.length, 'streets');
          setStreetlights(allStreetlights);

      // Handle Google Maps directions
      if (directionsResponse.ok) {
        const directionsData = await directionsResponse.json();
        console.log('Directions API response:', directionsData);
        setStreetRoutes(directionsData.routes || []);
      } else {
        const errorText = await directionsResponse.text();
        console.error('❌ Directions API failed:', directionsResponse.status, errorText);
        console.warn('Google Maps directions failed, using streetlight routes only');
        setStreetRoutes([]);
      }
      
    } catch (err) {
      setError(err.message);
      console.error('Error fetching path data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const getRouteStats = () => {
    if (!routeData) return null;

    const bestRoute = routeData.routes?.[0];
    return {
      totalLights: routeData.totalStreetlights,
      bestRouteLights: bestRoute?.streetlights || 0,
      bestRouteScore: bestRoute?.score || 0,
      bestStreet: routeData.streetScores?.[0]?.street || 'Unknown'
    };
  };

  const stats = getRouteStats();

  const getRouteColor = (index) => {
    const colors = ['#4285F4', '#34A853', '#FBBC04', '#EA4335'];
    return colors[index % colors.length];
  };

  // Function to calculate distance between two points using Haversine formula
  const calculateDistance = (lat1, lng1, lat2, lng2) => {
    const R = 6371000; // Earth's radius in meters
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLng/2) * Math.sin(dLng/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c; // Distance in meters
  };

  // Function to decode polyline (simplified version)
  const decodePolyline = (encoded) => {
    const points = [];
    let index = 0;
    const len = encoded.length;
    let lat = 0;
    let lng = 0;

    while (index < len) {
      let b, shift = 0, result = 0;
      do {
        b = encoded.charAt(index++).charCodeAt(0) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);
      const dlat = ((result & 1) ? ~(result >> 1) : (result >> 1));
      lat += dlat;

      shift = 0;
      result = 0;
      do {
        b = encoded.charAt(index++).charCodeAt(0) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);
      const dlng = ((result & 1) ? ~(result >> 1) : (result >> 1));
      lng += dlng;

      points.push({ lat: lat / 1e5, lng: lng / 1e5 });
    }

    return points;
  };

  // Function to count streetlights near a route
  const countStreetlightsNearRoute = (routePath, streetlights, maxDistanceMeters = 50) => {
    let count = 0;
    
    streetlights.forEach(light => {
      const lightLat = parseFloat(light.latitude);
      const lightLng = parseFloat(light.longitude);
      
      // Check distance to each point in the route
      let minDistance = Infinity;
      routePath.forEach(point => {
        const distance = calculateDistance(point.lat, point.lng, lightLat, lightLng);
        minDistance = Math.min(minDistance, distance);
      });
      
      if (minDistance <= maxDistanceMeters) {
        count++;
      }
    });
    
    return count;
  };

  // Calculate streetlight counts for each route
  const getRouteStreetlightCounts = () => {
    if (!streetRoutes || streetRoutes.length === 0 || !streetlights || streetlights.length === 0) {
      return [];
    }

    return streetRoutes.map((route, index) => {
      if (route.polyline && route.polyline.length > 0) {
        try {
          const decodedPath = decodePolyline(route.polyline);
          const streetlightCount = countStreetlightsNearRoute(decodedPath, streetlights, 50);
          return {
            ...route,
            streetlightCount: streetlightCount,
            routeIndex: index
          };
        } catch (error) {
          console.error(`Error calculating streetlights for route ${index}:`, error);
          return {
            ...route,
            streetlightCount: 0,
            routeIndex: index
          };
        }
      }
      return {
        ...route,
        streetlightCount: 0,
        routeIndex: index
      };
    });
  };

  const routesWithStreetlights = getRouteStreetlightCounts();

  // Handle route selection
  const handleRouteSelect = (routeIndex) => {
    console.log('Route selected:', routeIndex);
    // If clicking the same route, deselect it (show all routes)
    if (selectedRouteIndex === routeIndex) {
      setSelectedRouteIndex(null);
      console.log('Route deselected - showing all routes');
    } else {
      setSelectedRouteIndex(routeIndex);
    }
  };

  return (
    <Box sx={{ p: 3 }}>
        <Typography variant="h4" component="h1" gutterBottom align="center">
          Walking Buddy
        </Typography>

      {/* Search Bar Above Map */}
      <Card sx={{ mb: 3, boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }}>
        <CardContent sx={{ p: 3 }}>
          <Typography variant="h6" gutterBottom sx={{ mb: 2 }}>
            <Route sx={{ mr: 1, verticalAlign: 'middle' }} />
            Plan Your Route
          </Typography>
          
          <AddressInput 
            onSubmit={handleAddressSubmit}
            isLoading={isLoading}
          />

          {/* Preset Location Buttons */}
          <Box sx={{ mt: 3 }}>
            <Typography variant="subtitle2" gutterBottom sx={{ mb: 2 }}>
              <MyLocation sx={{ mr: 1, verticalAlign: 'middle' }} />
              Quick Select Locations
            </Typography>
            
            <Box sx={{ mb: 2 }}>
              <Typography variant="body2" color="text.secondary" gutterBottom>
                Start Location:
              </Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                {sampleLocations.map((location, index) => (
                  <Chip
                    key={`start-${index}`}
                    label={location.name}
                    size="small"
                    onClick={() => handlePresetLocationClick(location, 'start')}
                    variant={startLocation?.lat === location.lat ? 'filled' : 'outlined'}
                    color={startLocation?.lat === location.lat ? 'primary' : 'default'}
                    disabled={isLoading}
                  />
                ))}
              </Box>
            </Box>

            <Box>
              <Typography variant="body2" color="text.secondary" gutterBottom>
                End Location:
              </Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                {sampleLocations.map((location, index) => (
                  <Chip
                    key={`end-${index}`}
                    label={location.name}
                    size="small"
                    onClick={() => handlePresetLocationClick(location, 'end')}
                    variant={endLocation?.lat === location.lat ? 'filled' : 'outlined'}
                    color={endLocation?.lat === location.lat ? 'primary' : 'default'}
                    disabled={isLoading}
                  />
                ))}
              </Box>
            </Box>
          </Box>

          {error && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {error}
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Manual Pathfinding Button */}
      <Card sx={{ mb: 3, backgroundColor: '#e3f2fd' }}>
        <CardContent sx={{ textAlign: 'center', py: 2 }}>
          <Typography variant="h6" color="primary" gutterBottom>
            <Route sx={{ mr: 1, verticalAlign: 'middle' }} />
            Test Pathfinding
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Click to test with sample locations (Downtown Berkeley → Marina)
          </Typography>
          <Button
            variant="contained"
            color="primary"
            size="large"
            startIcon={<Route />}
            onClick={() => {
              console.log('🧪 Manual test triggered - button clicked');
              console.log('🧪 About to call handleFindPath');
              handleFindPath({
                start: { lat: 37.8703, lng: -122.2708, name: 'Downtown Berkeley' },
                end: { lat: 37.8666, lng: -122.3171, name: 'Berkeley Marina' }
              });
              console.log('🧪 handleFindPath call completed');
            }}
            sx={{
              fontSize: '1.1rem',
              py: 1.5,
              px: 4,
              borderRadius: 2,
              boxShadow: 3,
              '&:hover': {
                boxShadow: 6,
                transform: 'translateY(-2px)',
              },
              transition: 'all 0.2s ease-in-out'
            }}
          >
            Test Pathfinding
          </Button>
        </CardContent>
      </Card>

      {/* Emergency Button */}
      <Card sx={{ mb: 3, backgroundColor: '#ffebee' }}>
        <CardContent sx={{ textAlign: 'center', py: 2 }}>
                <Typography variant="h6" color="error" gutterBottom>
                  <Phone sx={{ mr: 1, verticalAlign: 'middle' }} />
                  Emergency
                </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            If you feel unsafe or are in immediate danger
          </Typography>
          <Button
            variant="contained"
            color="error"
            size="large"
            startIcon={<Phone />}
            onClick={handleEmergencyCall}
            sx={{
              fontSize: '1.1rem',
              py: 1.5,
              px: 4,
              borderRadius: 2,
              boxShadow: 3,
              '&:hover': {
                boxShadow: 6,
                transform: 'translateY(-2px)',
              },
              transition: 'all 0.2s ease-in-out'
            }}
          >
            Call 911
          </Button>
        </CardContent>
      </Card>

      {/* Map and Route Options Side by Side */}
      <Grid container spacing={3} sx={{ mb: 3 }}>
        {/* Map */}
        <Grid item xs={12} md={8}>
          <Card sx={{ height: '600px' }}>
            <CardContent sx={{ height: '100%', p: 0 }}>
              <GoogleMap
                startLocation={startLocation}
                endLocation={endLocation}
                onLocationSelect={(location, type) => {
                  console.log('📍 Location selected:', { location, type, startLocation, endLocation });
                  if (type === 'start') setStartLocation(location);
                  else setEndLocation(location);
                  
                  // If both locations are set, automatically trigger pathfinding
                  if ((type === 'start' && endLocation) || (type === 'end' && startLocation)) {
                    const start = type === 'start' ? location : startLocation;
                    const end = type === 'end' ? location : endLocation;
                    console.log('🔄 Auto-triggering pathfinding:', { start, end });
                    handleFindPath({ start, end });
                  }
                }}
                streetlights={streetlights}
                routes={streetRoutes}
                isLoading={isLoading}
                selectedRouteIndex={selectedRouteIndex}
              />
              {console.log('🔍 GoogleMap props:', { streetlights: streetlights.length, routes: streetRoutes.length, isLoading, selectedRouteIndex })}
            </CardContent>
          </Card>
        </Grid>

        {/* Route Options Panel */}
        <Grid item xs={12} md={4}>
          {routesWithStreetlights.length > 0 && (
            <Card sx={{ height: '600px', overflow: 'auto' }}>
              <CardContent>
                <Typography variant="h6" gutterBottom>
                  Route Options
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                  Routes ranked by safety (streetlight count)
                </Typography>
                
                {/* Show All Routes Button */}
                <Box sx={{ mb: 2 }}>
                  <Button
                    variant={selectedRouteIndex === null ? "contained" : "outlined"}
                    color="primary"
                    size="small"
                    onClick={() => setSelectedRouteIndex(null)}
                    sx={{ mb: 1 }}
                  >
                    Show All Routes
                  </Button>
                  {selectedRouteIndex !== null && (
                    <Typography variant="caption" color="text.secondary" display="block">
                      Click a route to show only that route, or click again to deselect
                    </Typography>
                  )}
                </Box>
                
                <List>
                  {routesWithStreetlights
                    .sort((a, b) => b.streetlightCount - a.streetlightCount) // Sort by streetlight count (safest first)
                    .map((route, sortedIndex) => (
                    <ListItem 
                      key={route.routeIndex}
                      button
                      onClick={() => handleRouteSelect(route.routeIndex)}
                      sx={{
                        borderRadius: 1,
                        mb: 1,
                        border: selectedRouteIndex === route.routeIndex ? '2px solid #1976d2' : 
                               sortedIndex === 0 ? '2px solid #4caf50' : '1px solid #e0e0e0',
                        backgroundColor: selectedRouteIndex === route.routeIndex ? '#e3f2fd' :
                                       sortedIndex === 0 ? '#f1f8e9' : 'transparent'
                      }}
                    >
                      <ListItemIcon>
                        <Box
                          sx={{
                            width: 20,
                            height: 20,
                            borderRadius: '50%',
                            backgroundColor: getRouteColor(route.routeIndex),
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'white',
                            fontSize: '12px',
                            fontWeight: 'bold'
                          }}
                        >
                          {route.routeIndex + 1}
                        </Box>
                      </ListItemIcon>
                      <ListItemText
                        primary={route.name}
                        secondary={
                        <Box>
                          <Typography variant="body2" color="text.secondary" component="span">
                            {route.description}
                          </Typography>
                          <Box sx={{ mt: 1, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                            <Chip 
                              label={`${route.distance}`}
                              size="small"
                              color="primary"
                              variant="outlined"
                            />
                            <Chip 
                              label={`${route.duration}`}
                              size="small"
                              color="secondary"
                              variant="outlined"
                            />
                            <Chip 
                              label={`${route.streetlightCount} lights`}
                              size="small"
                              color={sortedIndex === 0 ? "success" : "default"}
                              variant={sortedIndex === 0 ? "filled" : "outlined"}
                              icon={<Lightbulb />}
                            />
                            {sortedIndex === 0 && (
                              <Chip 
                                label="Safest"
                                size="small"
                                color="success"
                                variant="filled"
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
        </Grid>
      </Grid>


      {/* Route Details */}
      {routeData && routeData.routes && (
        <Card sx={{ mt: 3 }}>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              <Directions sx={{ mr: 1, verticalAlign: 'middle' }} />
              Route Options
            </Typography>
            <Grid container spacing={2}>
              {routeData.routes.map((route, index) => (
                <Grid item xs={12} md={4} key={index}>
                  <Paper sx={{ p: 2, height: '100%' }}>
                    <Typography variant="h6" gutterBottom>
                      {route.name}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                      {route.description}
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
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
                      {route.distance && (
                        <Chip
                          label={`${route.distance.toFixed(2)} km`}
                          size="small"
                          color="default"
                          variant="outlined"
                        />
                      )}
                    </Box>
                    {route.streets && route.streets.length > 0 && (
                      <Box>
                        <Typography variant="caption" color="text.secondary">
                          Streets: {route.streets.join(', ')}
                        </Typography>
                      </Box>
                    )}
                  </Paper>
                </Grid>
              ))}
            </Grid>
          </CardContent>
        </Card>
      )}
    </Box>
  );
};

export default SimplePathfindingApp;
