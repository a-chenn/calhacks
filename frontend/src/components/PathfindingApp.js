import React, { useState } from 'react';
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
  Divider,
  Chip,
  Paper
} from '@mui/material';
import {
  SearchIcon,
  MyLocationIcon,
  RouteIcon,
  LightbulbIcon
} from '@mui/icons-material';
import GoogleMap from './GoogleMap';

const PathfindingApp = () => {
  const [startAddress, setStartAddress] = useState('');
  const [endAddress, setEndAddress] = useState('');
  const [startLocation, setStartLocation] = useState(null);
  const [endLocation, setEndLocation] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [routeData, setRouteData] = useState(null);

  // Sample Berkeley locations for quick testing
  const sampleLocations = [
    { name: 'UC Berkeley', lat: 37.8719, lng: -122.2585 },
    { name: 'Downtown Berkeley', lat: 37.8703, lng: -122.2708 },
    { name: 'Berkeley Marina', lat: 37.8666, lng: -122.3171 },
    { name: 'Elmwood District', lat: 37.8765, lng: -122.2604 }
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

  const handleFindPath = async () => {
    if (!startLocation || !endLocation) {
      setError('Please select both start and end locations');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('https://stepright-production.up.railway.app/api/streetlights/best-path', {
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
        throw new Error('Failed to find path');
      }

      const data = await response.json();
      setRouteData(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const getRouteStats = () => {
    if (!routeData) return null;

    const bestRoute = routeData.routes?.[0];
    return {
      totalLights: routeData.totalStreetlights || 0,
      bestRouteLights: bestRoute?.streetlights || 0,
      bestRouteScore: bestRoute?.score || 0,
      path: routeData.route?.overview_polyline?.points || ''
    };
  };

  const stats = getRouteStats();

  // Extract the route path from the Google Maps Directions API response
  const routePath = routeData?.route?.legs?.[0]?.steps?.map(step => ({
    start: { lat: step.start_location.lat, lng: step.start_location.lng },
    end: { lat: step.end_location.lat, lng: step.end_location.lng }
  })) || [];

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" component="h1" gutterBottom align="center">
        🛣️ Berkeley Streetlight Pathfinder
      </Typography>
      <Typography variant="subtitle1" color="text.secondary" align="center" sx={{ mb: 4 }}>
        Find the safest, most well-lit routes through Berkeley
      </Typography>

      {/* Map Panel */}
      <Box sx={{ mb: 3, height: '500px' }}>
        <GoogleMap
          startLocation={startLocation}
          endLocation={endLocation}
          onLocationSelect={handleLocationSelect}
        />
      </Box>

      <Grid container spacing={3}>
        {/* Input Panel */}
        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                <RouteIcon sx={{ mr: 1, verticalAlign: 'middle' }} />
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
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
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
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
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
              </Box>

              <Button
                fullWidth
                variant="contained"
                startIcon={<SearchIcon />}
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

              {stats && (
                <Paper sx={{ p: 2, bgcolor: 'grey.50' }}>
                  <Typography variant="subtitle2" gutterBottom>
                    <LightbulbIcon sx={{ mr: 1, verticalAlign: 'middle' }} />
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

        {/* Results Panel */}
        <Grid item xs={12} md={8}>
          <Card sx={{ height: '600px' }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                Route Results
              </Typography>
              {isLoading && (
                <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '400px' }}>
                  <CircularProgress />
                </Box>
              )}
              {!isLoading && !routeData && (
                <Typography color="text.secondary">
                  Select locations and click "Find Best Route" to see results
                </Typography>
              )}
              {routeData && (
                <Box>
                  <Typography variant="body1" gutterBottom>
                    Found {routeData.routes?.length || 0} route options
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Total streetlights in area: {routeData.totalStreetlights || 0}
                  </Typography>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Route Details */}
      {routeData && routeData.routes && (
        <Card sx={{ mt: 3 }}>
          <CardContent>
            <Typography variant="h6" gutterBottom>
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

export default PathfindingApp;
