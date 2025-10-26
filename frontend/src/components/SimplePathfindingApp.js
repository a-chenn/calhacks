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
import AddressInput from './AddressInput';
import FeedbackBox from './FeedbackBox';

const SimplePathfindingApp = () => {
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
    
    // If both locations are set, automatically trigger pathfinding
    if ((type === 'start' && endLocation) || (type === 'end' && startLocation)) {
      const start = type === 'start' ? location : startLocation;
      const end = type === 'end' ? location : endLocation;
      handleFindPath({ start, end });
    }
  };

  const handleFindPath = async (locations = null) => {
    const start = locations?.start || startLocation;
    const end = locations?.end || endLocation;
    
    if (!start || !end) {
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
          startLat: start.lat,
          startLng: start.lng,
          endLat: end.lat,
          endLng: end.lng,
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

      {/* Map */}
      <Card sx={{ height: '600px', mb: 3 }}>
        <CardContent sx={{ height: '100%', p: 0 }}>
          <StreetlightMap
            startLocation={startLocation}
            endLocation={endLocation}
            streetlights={streetlights}
            routes={routeData?.routes || []}
            isLoading={isLoading}
          />
        </CardContent>
      </Card>

      {/* Route Statistics Panel */}
      {stats && (
        <Card sx={{ mb: 3 }}>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              <Lightbulb sx={{ mr: 1, verticalAlign: 'middle' }} />
              Route Statistics
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={6} sm={3}>
                <Box sx={{ textAlign: 'center', p: 1 }}>
                  <Typography variant="h4" color="primary" fontWeight="bold">
                    {stats.totalLights}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Total Streetlights
                  </Typography>
                </Box>
              </Grid>
              <Grid item xs={6} sm={3}>
                <Box sx={{ textAlign: 'center', p: 1 }}>
                  <Typography variant="h4" color="secondary" fontWeight="bold">
                    {stats.bestRouteLights}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Best Route Lights
                  </Typography>
                </Box>
              </Grid>
              <Grid item xs={12} sm={6}>
                <Box sx={{ p: 1 }}>
                  <Typography variant="body2" color="text.secondary" gutterBottom>
                    Best Street
                  </Typography>
                  <Typography variant="h6" fontWeight="bold">
                    {stats.bestStreet}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Route Score: {stats.bestRouteScore.toFixed(1)}
                  </Typography>
                </Box>
              </Grid>
            </Grid>
          </CardContent>
        </Card>
      )}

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

      {/* Feedback Section */}
      <Card sx={{ mt: 3 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            📝 Your Feedback
          </Typography>
          <FeedbackBox location={endLocation} />
          {!endLocation && (
            <Typography color="text.secondary" sx={{ mt: 2, fontSize: '0.875rem' }}>
              Select a destination to provide location-specific feedback
            </Typography>
          )}
        </CardContent>
      </Card>
    </Box>
  );
};

export default SimplePathfindingApp;
