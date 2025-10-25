import React, { useState, useEffect } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  TextField,
  Button,
  Grid,
  Alert,
  CircularProgress,
  Chip,
  Paper,
  Divider
} from '@mui/material';
import {
  Search,
  MyLocation,
  Route,
  Lightbulb,
  Directions
} from '@mui/icons-material';
import StreetlightMap from './StreetlightMap';

const SimplePathfindingApp = () => {
  const [startAddress, setStartAddress] = useState('');
  const [endAddress, setEndAddress] = useState('');
  const [startLocation, setStartLocation] = useState(null);
  const [endLocation, setEndLocation] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [routeData, setRouteData] = useState(null);
  const [streetlights, setStreetlights] = useState([]);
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

  const handleLocationSelect = (location, type) => {
    if (type === 'start') {
      setStartLocation(location);
      setStartAddress(`${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}`);
    } else {
      setEndLocation(location);
      setEndAddress(`${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}`);
    }
  };

  const handleSampleLocationClick = (location, type) => {
    handleLocationSelect(location, type);
  };

  const requestLocation = (type) => {
    setIsRequestingLocation(true);
    setLocationError(null);

    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const location = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          };
          
          if (type === 'start') {
            setStartLocation(location);
            setStartAddress(`${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}`);
          } else {
            setEndLocation(location);
            setEndAddress(`${location.lat.toFixed(4)}, ${location.lng.toFixed(4)}`);
          }
          
          setLocationError(null);
          setIsRequestingLocation(false);
        },
        (error) => {
          let errorMessage = "Could not get your current location. ";
          switch (error.code) {
            case error.PERMISSION_DENIED:
              errorMessage += "Please enable location access in your browser settings.";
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

  const handleFindPath = async () => {
    if (!startLocation || !endLocation) {
      setError('Please select both start and end locations');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      // Fetch pathfinding data
      const pathResponse = await fetch('http://localhost:3001/api/streetlights/best-path', {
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

      if (!pathResponse.ok) {
        throw new Error('Failed to find path');
      }

      const pathData = await pathResponse.json();
      setRouteData(pathData);

      // Extract streetlights from the pathfinding response
      // The pathfinding API already includes all streetlights in the area
      const allStreetlights = [];
      if (pathData.streetScores) {
        pathData.streetScores.forEach(street => {
          if (street.lights) {
            allStreetlights.push(...street.lights);
          }
        });
      }
      setStreetlights(allStreetlights);
      
    } catch (err) {
      setError(err.message);
      console.error('Error fetching path data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const getRouteStats = () => {
    if (!routeData) return null;

    const bestRoute = routeData.routes[0];
    return {
      totalLights: routeData.totalStreetlights,
      bestRouteLights: bestRoute?.streetlights || 0,
      bestRouteScore: bestRoute?.score || 0,
      bestStreet: routeData.streetScores[0]?.street || 'Unknown'
    };
  };

  const stats = getRouteStats();

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" component="h1" gutterBottom align="center">
        🛣️ Berkeley Streetlight Pathfinder
      </Typography>
      <Typography variant="subtitle1" color="text.secondary" align="center" sx={{ mb: 4 }}>
        Find the safest, most well-lit routes through Berkeley
      </Typography>

      <Grid container spacing={3}>
        {/* Input Panel */}
        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                <Route sx={{ mr: 1, verticalAlign: 'middle' }} />
                Plan Your Route
              </Typography>
              
              <Box sx={{ mb: 3 }}>
                <Typography variant="subtitle2" gutterBottom>
                  Start Location
                </Typography>
                <TextField
                  fullWidth
                  size="small"
                  value={startAddress}
                  onChange={(e) => setStartAddress(e.target.value)}
                  placeholder="Enter start address or coordinates"
                  sx={{ mb: 1 }}
                />
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 1 }}>
                  {sampleLocations.map((location, index) => (
                    <Chip
                      key={index}
                      label={location.name}
                      size="small"
                      onClick={() => handleSampleLocationClick(location, 'start')}
                      variant={startLocation?.lat === location.lat ? 'filled' : 'outlined'}
                      color={startLocation?.lat === location.lat ? 'primary' : 'default'}
                    />
                  ))}
                </Box>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<MyLocation />}
                  onClick={() => requestLocation('start')}
                  disabled={isRequestingLocation}
                  sx={{ mb: 1 }}
                >
                  {isRequestingLocation ? 'Getting Location...' : 'Use My Location'}
                </Button>
              </Box>

              <Box sx={{ mb: 3 }}>
                <Typography variant="subtitle2" gutterBottom>
                  End Location
                </Typography>
                <TextField
                  fullWidth
                  size="small"
                  value={endAddress}
                  onChange={(e) => setEndAddress(e.target.value)}
                  placeholder="Enter end address or coordinates"
                  sx={{ mb: 1 }}
                />
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 1 }}>
                  {sampleLocations.map((location, index) => (
                    <Chip
                      key={index}
                      label={location.name}
                      size="small"
                      onClick={() => handleSampleLocationClick(location, 'end')}
                      variant={endLocation?.lat === location.lat ? 'filled' : 'outlined'}
                      color={endLocation?.lat === location.lat ? 'primary' : 'default'}
                    />
                  ))}
                </Box>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<MyLocation />}
                  onClick={() => requestLocation('end')}
                  disabled={isRequestingLocation}
                  sx={{ mb: 1 }}
                >
                  {isRequestingLocation ? 'Getting Location...' : 'Use My Location'}
                </Button>
              </Box>

              <Button
                fullWidth
                variant="contained"
                startIcon={<Search />}
                onClick={handleFindPath}
                disabled={!startLocation || !endLocation || isLoading}
                sx={{ mb: 2 }}
              >
                {isLoading ? 'Finding Best Route...' : 'Find Best Route'}
              </Button>

              {error && (
                <Alert severity="error" sx={{ mb: 2 }}>
                  {error}
                </Alert>
              )}

              {locationError && (
                <Alert severity="warning" sx={{ mb: 2 }}>
                  {locationError}
                </Alert>
              )}

              {stats && (
                <Paper sx={{ p: 2, bgcolor: 'grey.50' }}>
                  <Typography variant="subtitle2" gutterBottom>
                    <Lightbulb sx={{ mr: 1, verticalAlign: 'middle' }} />
                    Route Statistics
                  </Typography>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">Total Streetlights:</Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {stats.totalLights}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">Best Route Lights:</Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {stats.bestRouteLights}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography variant="body2">Best Street:</Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {stats.bestStreet}
                    </Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Typography variant="body2">Route Score:</Typography>
                    <Typography variant="body2" fontWeight="bold">
                      {stats.bestRouteScore.toFixed(1)}
                    </Typography>
                  </Box>
                </Paper>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Map Panel */}
        <Grid item xs={12} md={8}>
          <Card sx={{ height: '600px' }}>
            <CardContent sx={{ height: '100%', p: 0 }}>
              <StreetlightMap
                startLocation={startLocation}
                endLocation={endLocation}
                onLocationSelect={handleLocationSelect}
                streetlights={streetlights}
                routes={routeData?.routes || []}
                isLoading={isLoading}
              />
            </CardContent>
          </Card>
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
