const express = require('express');
const cors = require('cors');
const axios = require('axios');
require('dotenv').config();
const { addFeedback, getAllFeedback, getFeedbackByLocation } = require('./feedback');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors({
  origin: 'http://localhost:3000',
  methods: ['GET', 'POST'],
  credentials: true
}));
app.use(express.json());

// Feedback endpoints
app.post('/api/feedback', async (req, res) => {
  try {
    const { rating, feedback, location } = req.body;
    
    // More specific validation
    if (!rating) {
      return res.status(400).json({ error: 'Please provide a safety rating' });
    }
    
    if (!location) {
      return res.status(400).json({ error: 'Please select a location on the map' });
    }
    
    if (!location.lat || !location.lng) {
      return res.status(400).json({ error: 'Invalid location coordinates' });
    }

    // Log the received data for debugging
    console.log('Received feedback:', { rating, feedback, location });

    const newFeedback = await addFeedback({
      rating,
      feedback,
      location
    });

    // Log the saved feedback for debugging
    console.log('Saved feedback:', newFeedback);

    res.json(newFeedback);
  } catch (error) {
    console.error('Error saving feedback:', error);
    res.status(500).json({ error: error.message || 'Failed to save feedback' });
  }
});

app.get('/api/feedback', async (req, res) => {
  try {
    const { lat, lng, radius } = req.query;
    
    if (lat && lng) {
      const nearbyFeedback = await getFeedbackByLocation(
        parseFloat(lat),
        parseFloat(lng),
        radius ? parseFloat(radius) : undefined
      );
      res.json(nearbyFeedback);
    } else {
      const allFeedback = await getAllFeedback();
      res.json(allFeedback);
    }
  } catch (error) {
    console.error('Error retrieving feedback:', error);
    res.status(500).json({ error: 'Failed to retrieve feedback' });
  }
});

// Berkeley Streetlights API configuration
const BERKELEY_API_BASE_URL = 'https://data.cityofberkeley.info/api/v3/views/dz4s-un9u';
const APP_TOKEN = process.env.BERKELEY_APP_TOKEN || 'k125LqcmhWzQVPsm4BIA0xFD3';

// Google Maps API configuration
const GOOGLE_MAPS_API_KEY = process.env.GOOGLE_MAPS_API_KEY || 'AIzaSyByxk8xDC3PJ7KYD3XKkKVdcVUqI_iRRiY';

// Helper function to decode Google Maps polyline
function decodePolyline(encoded) {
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
}

// Helper function to make API requests to Berkeley API
async function fetchBerkeleyData(endpoint, params = {}) {
  try {
    const url = `${BERKELEY_API_BASE_URL}${endpoint}`;
    const config = {
      params: {
        app_token: APP_TOKEN,
        ...params
      }
    };
    
    const response = await axios.get(url, config);
    return response.data;
  } catch (error) {
    console.error('Berkeley API Error:', error.response?.data || error.message);
    throw error;
  }
}

// Routes

// Get all streetlights with pagination
app.get('/api/streetlights', async (req, res) => {
  try {
    const { pageNumber = 1, pageSize = 100, facilityid } = req.query;
    
    let query = `SELECT *`;
    if (facilityid) {
      query += ` WHERE \`facilityid\`='${facilityid}'`;
    }
    
    const params = {
      pageNumber: parseInt(pageNumber),
      pageSize: parseInt(pageSize),
      query: query
    };
    
    const data = await fetchBerkeleyData('/query.json', params);
    res.json(data);
  } catch (error) {
    res.status(500).json({ 
      error: 'Failed to fetch streetlights data',
      details: error.message 
    });
  }
});

// Get streetlights by specific criteria
app.get('/api/streetlights/search', async (req, res) => {
  try {
    const { 
      facilityid, 
      streetname, 
      wattage, 
      lumens,
      pageNumber = 1, 
      pageSize = 100 
    } = req.query;
    
    let whereConditions = [];
    
    if (facilityid) whereConditions.push(`\`facilityid\`='${facilityid}'`);
    if (streetname) whereConditions.push(`\`streetname\` LIKE '%${streetname}%'`);
    if (wattage) whereConditions.push(`\`wattage\`=${wattage}`);
    if (lumens) whereConditions.push(`\`lumens\`=${lumens}`);
    
    let query = 'SELECT *';
    if (whereConditions.length > 0) {
      query += ` WHERE ${whereConditions.join(' AND ')}`;
    }
    
    const params = {
      pageNumber: parseInt(pageNumber),
      pageSize: parseInt(pageSize),
      query: query
    };
    
    const data = await fetchBerkeleyData('/query.json', params);
    res.json(data);
  } catch (error) {
    res.status(500).json({ 
      error: 'Failed to search streetlights',
      details: error.message 
    });
  }
});

// Get streetlights within a geographic area (requires lat/lng bounds)
app.get('/api/streetlights/nearby', async (req, res) => {
  try {
    const { 
      lat, 
      lng, 
      radius = 0.01, // Default ~1km radius
      pageNumber = 1, 
      pageSize = 100 
    } = req.query;
    
    if (!lat || !lng) {
      return res.status(400).json({ 
        error: 'Latitude and longitude are required' 
      });
    }
    
    // Create a bounding box around the point
    const latMin = parseFloat(lat) - parseFloat(radius);
    const latMax = parseFloat(lat) + parseFloat(radius);
    const lngMin = parseFloat(lng) - parseFloat(radius);
    const lngMax = parseFloat(lng) + parseFloat(radius);
    
    const query = `SELECT * WHERE latitude BETWEEN ${latMin} AND ${latMax} AND longitude BETWEEN ${lngMin} AND ${lngMax}`;
    
    const params = {
      pageNumber: parseInt(pageNumber),
      pageSize: parseInt(pageSize),
      query: query
    };
    
    const data = await fetchBerkeleyData('/query.json', params);
    res.json(data);
  } catch (error) {
    res.status(500).json({ 
      error: 'Failed to fetch nearby streetlights',
      details: error.message 
    });
  }
});

// Get streetlight statistics
app.get('/api/streetlights/stats', async (req, res) => {
  try {
    const query = `SELECT 
      COUNT(*) as total_lights,
      AVG(wattage) as avg_wattage,
      AVG(lumens) as avg_lumens,
      COUNT(DISTINCT streetname) as unique_streets
    `;
    
    const params = { query };
    const data = await fetchBerkeleyData('/query.json', params);
    res.json(data);
  } catch (error) {
    res.status(500).json({ 
      error: 'Failed to fetch streetlight statistics',
      details: error.message 
    });
  }
});

// Get unique street names
app.get('/api/streetlights/streets', async (req, res) => {
  try {
    const query = `SELECT DISTINCT streetname ORDER BY streetname`;
    const params = { query };
    const data = await fetchBerkeleyData('/query.json', params);
    res.json(data);
  } catch (error) {
    res.status(500).json({ 
      error: 'Failed to fetch street names',
      details: error.message 
    });
  }
});

// Find path with most streetlights between two points
app.post('/api/streetlights/best-path', async (req, res) => {
  try {
    const { startLat, startLng, endLat, endLng, maxRoutes = 3 } = req.body;
    
    if (!startLat || !startLng || !endLat || !endLng) {
      return res.status(400).json({ 
        error: 'Start and end coordinates are required' 
      });
    }
    
    // Get all streetlights in the area between start and end points (much larger search area)
    const latMin = Math.min(startLat, endLat) - 0.05;
    const latMax = Math.max(startLat, endLat) + 0.05;
    const lngMin = Math.min(startLng, endLng) - 0.05;
    const lngMax = Math.max(startLng, endLng) + 0.05;
    
    console.log(`Searching for streetlights in area: lat ${latMin} to ${latMax}, lng ${lngMin} to ${lngMax}`);
    
    const query = `SELECT * WHERE latitude BETWEEN ${latMin} AND ${latMax} AND longitude BETWEEN ${lngMin} AND ${lngMax}`;
    const params = { query };
    
    console.log(`Query: ${query}`);
    
    const streetlightsData = await fetchBerkeleyData('/query.json', params);
    const streetlights = streetlightsData || [];
    
    console.log(`Found ${streetlights.length} streetlights in search area`);
    if (streetlights.length > 0) {
      console.log(`Sample streetlight: ${streetlights[0].address} at ${streetlights[0].latitude}, ${streetlights[0].longitude}`);
    }
    
    // Group streetlights by street
    const streetGroups = {};
    streetlights.forEach(light => {
      const street = light.address || 'Unknown Street';
      if (!streetGroups[street]) {
        streetGroups[street] = [];
      }
      streetGroups[street].push(light);
    });
    
    // Calculate street scores (number of lights + average brightness)
    const streetScores = Object.keys(streetGroups).map(street => {
      const lights = streetGroups[street];
      const avgWattage = lights.reduce((sum, light) => sum + (parseInt(light.wattage) || 0), 0) / lights.length;
      
      return {
        street,
        lightCount: lights.length,
        avgWattage,
        score: lights.length * 0.8 + (avgWattage / 100) * 0.2, // Weighted score
        lights: lights
      };
    }).sort((a, b) => b.score - a.score);
    
    // Generate potential routes (simplified - in real app you'd use a routing service)
    const routes = generatePotentialRoutes(startLat, startLng, endLat, endLng, streetScores, maxRoutes);
    
    res.json({
      startPoint: { lat: startLat, lng: startLng },
      endPoint: { lat: endLat, lng: endLng },
      totalStreetlights: streetlights.length,
      routes: routes,
      streetScores: streetScores.slice(0, 10) // Top 10 streets by score
    });
    
  } catch (error) {
    res.status(500).json({ 
      error: 'Failed to calculate best path',
      details: error.message 
    });
  }
});

// Helper function to generate potential routes
function generatePotentialRoutes(startLat, startLng, endLat, endLng, streetScores, maxRoutes) {
  const routes = [];
  
  // Calculate distance between start and end points
  const distance = calculateDistance(startLat, startLng, endLat, endLng);
  
  // Route 1: Direct path (simplified)
  const directPath = generateDirectPath(startLat, startLng, endLat, endLng);
  routes.push({
    name: 'Direct Route',
    description: 'Most direct path between points',
    streetlights: 0,
    score: 0,
    distance: calculatePathDistance(directPath),
    path: directPath
  });
  
  // Route 2: Well-Lit Route - prioritize streets with most lights
  const wellLitRoute = generateWellLitRoute(startLat, startLng, endLat, endLng, streetScores);
  routes.push(wellLitRoute);
  
  // Route 3: Bright Route - prioritize streets with highest wattage
  const brightRoute = generateBrightRoute(startLat, startLng, endLat, endLng, streetScores);
  routes.push(brightRoute);
  
  // Route 4: Safe Route - balance of lights and brightness
  const safeRoute = generateSafeRoute(startLat, startLng, endLat, endLng, streetScores);
  routes.push(safeRoute);
  
  return routes.slice(0, maxRoutes).sort((a, b) => b.score - a.score);
}

// Calculate distance between two points
function calculateDistance(lat1, lng1, lat2, lng2) {
  const R = 6371; // Earth's radius in kilometers
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLng/2) * Math.sin(dLng/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

// Generate a direct path with intermediate waypoints
function generateDirectPath(startLat, startLng, endLat, endLng) {
  const path = [{ lat: startLat, lng: startLng }];
  
  // Add intermediate waypoints for a more realistic path
  const steps = 5;
  for (let i = 1; i < steps; i++) {
    const ratio = i / steps;
    path.push({
      lat: startLat + (endLat - startLat) * ratio,
      lng: startLng + (endLng - startLng) * ratio
    });
  }
  
  path.push({ lat: endLat, lng: endLng });
  return path;
}

// Generate route prioritizing streets with most lights
function generateWellLitRoute(startLat, startLng, endLat, endLng, streetScores) {
  const topStreets = streetScores.slice(0, 4); // Top 4 streets by light count
  let totalLights = 0;
  let routeScore = 0;
  const path = [{ lat: startLat, lng: startLng }];
  
  // Create waypoints along the top-lit streets
  topStreets.forEach((street, index) => {
    totalLights += street.lightCount;
    routeScore += street.score;
    
    // Add 2-3 waypoints per street for realistic routing
    const streetLights = street.lights;
    const waypointCount = Math.min(3, Math.ceil(streetLights.length / 10));
    
    for (let i = 0; i < waypointCount; i++) {
      const lightIndex = Math.floor((i + 1) * streetLights.length / (waypointCount + 1));
      if (streetLights[lightIndex]) {
        path.push({
          lat: parseFloat(streetLights[lightIndex].latitude),
          lng: parseFloat(streetLights[lightIndex].longitude)
        });
      }
    }
  });
  
  path.push({ lat: endLat, lng: endLng });
  
  return {
    name: 'Well-Lit Route',
    description: `Route through ${topStreets.length} streets with most streetlights`,
    streetlights: totalLights,
    score: routeScore,
    streets: topStreets.map(s => s.street),
    distance: calculatePathDistance(path),
    path: path
  };
}

// Generate route prioritizing streets with highest brightness
function generateBrightRoute(startLat, startLng, endLat, endLng, streetScores) {
  // Sort by average wattage instead of light count
  const brightStreets = [...streetScores]
    .sort((a, b) => b.avgWattage - a.avgWattage)
    .slice(0, 3);
  
  let totalLights = 0;
  let routeScore = 0;
  const path = [{ lat: startLat, lng: startLng }];
  
  brightStreets.forEach(street => {
    totalLights += street.lightCount;
    routeScore += street.score;
    
    // Add waypoints for brightest lights
    const brightLights = street.lights
      .filter(light => parseInt(light.wattage) > street.avgWattage)
      .slice(0, 2);
    
    brightLights.forEach(light => {
      path.push({
        lat: parseFloat(light.latitude),
        lng: parseFloat(light.longitude)
      });
    });
  });
  
  path.push({ lat: endLat, lng: endLng });
  
  return {
    name: 'Bright Route',
    description: `Route through streets with highest wattage lights`,
    streetlights: totalLights,
    score: routeScore,
    streets: brightStreets.map(s => s.street),
    distance: calculatePathDistance(path),
    path: path
  };
}

// Generate safe route balancing lights and brightness
function generateSafeRoute(startLat, startLng, endLat, endLng, streetScores) {
  // Select streets that have both good light count and brightness
  const safeStreets = streetScores
    .filter(street => street.lightCount >= 10 && street.avgWattage >= 50)
    .slice(0, 3);
  
  let totalLights = 0;
  let routeScore = 0;
  const path = [{ lat: startLat, lng: startLng }];
  
  safeStreets.forEach(street => {
    totalLights += street.lightCount;
    routeScore += street.score;
    
    // Add strategic waypoints
    const midPoint = Math.floor(street.lights.length / 2);
    if (street.lights[midPoint]) {
      path.push({
        lat: parseFloat(street.lights[midPoint].latitude),
        lng: parseFloat(street.lights[midPoint].longitude)
      });
    }
  });
  
  path.push({ lat: endLat, lng: endLng });
  
  return {
    name: 'Safe Route',
    description: `Route balancing light count and brightness for safety`,
    streetlights: totalLights,
    score: routeScore,
    streets: safeStreets.map(s => s.street),
    distance: calculatePathDistance(path),
    path: path
  };
}

// Calculate total distance of a path
function calculatePathDistance(path) {
  let totalDistance = 0;
  for (let i = 1; i < path.length; i++) {
    totalDistance += calculateDistance(
      path[i-1].lat, path[i-1].lng,
      path[i].lat, path[i].lng
    );
  }
  return totalDistance;
}

// Test endpoint for pathfinding with sample Berkeley coordinates
app.get('/api/streetlights/test-path', async (req, res) => {
  try {
    // Sample coordinates: UC Berkeley to Downtown Berkeley
    const startLat = 37.8719; // UC Berkeley
    const startLng = -122.2585;
    const endLat = 37.8703; // Downtown Berkeley
    const endLng = -122.2708;
    
    // Get all streetlights in the area (much larger search area)
    const latMin = Math.min(startLat, endLat) - 0.05;
    const latMax = Math.max(startLat, endLat) + 0.05;
    const lngMin = Math.min(startLng, endLng) - 0.05;
    const lngMax = Math.max(startLng, endLng) + 0.05;
    
    const query = `SELECT * WHERE latitude BETWEEN ${latMin} AND ${latMax} AND longitude BETWEEN ${lngMin} AND ${lngMax}`;
    const params = { query };
    
    const streetlightsData = await fetchBerkeleyData('/query.json', params);
    const streetlights = streetlightsData || [];
    
    // Group by street and calculate scores
    const streetGroups = {};
    streetlights.forEach(light => {
      const street = light.address || 'Unknown Street';
      if (!streetGroups[street]) {
        streetGroups[street] = [];
      }
      streetGroups[street].push(light);
    });
    
    const streetScores = Object.keys(streetGroups).map(street => {
      const lights = streetGroups[street];
      const avgWattage = lights.reduce((sum, light) => sum + (parseInt(light.wattage) || 0), 0) / lights.length;
      
      return {
        street,
        lightCount: lights.length,
        avgWattage,
        score: lights.length + (avgWattage / 100),
        lights: lights.slice(0, 3) // Sample of lights for display
      };
    }).sort((a, b) => b.score - a.score);
    
    res.json({
      message: 'Test path from UC Berkeley to Downtown Berkeley',
      startPoint: { lat: startLat, lng: startLng, name: 'UC Berkeley' },
      endPoint: { lat: endLat, lng: endLng, name: 'Downtown Berkeley' },
      totalStreetlights: streetlights.length,
      topStreets: streetScores.slice(0, 5),
      sampleStreetlights: streetlights.slice(0, 10)
    });
    
  } catch (error) {
    res.status(500).json({ 
      error: 'Failed to test pathfinding',
      details: error.message 
    });
  }
});

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('Server Error:', error);
  res.status(500).json({ 
    error: 'Internal server error',
    details: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong'
  });
});

// Get Google Maps directions for street-level routing
app.post('/api/directions', async (req, res) => {
  try {
    const { startLat, startLng, endLat, endLng } = req.body;
    
    console.log('🗺️ Directions request:', { startLat, startLng, endLat, endLng });
    
    if (!startLat || !startLng || !endLat || !endLng) {
      return res.status(400).json({ error: 'Missing required coordinates' });
    }
    
    if (!GOOGLE_MAPS_API_KEY) {
      console.error('❌ Google Maps API key not configured');
      return res.status(500).json({ error: 'Google Maps API key not configured' });
    }
    
    console.log('🔑 Using Google Maps API key:', GOOGLE_MAPS_API_KEY ? 'Present' : 'Missing');
    
    const origin = `${startLat},${startLng}`;
    const destination = `${endLat},${endLng}`;
    
    const directionsUrl = `https://maps.googleapis.com/maps/api/directions/json?origin=${origin}&destination=${destination}&key=${GOOGLE_MAPS_API_KEY}`;
    
    console.log('🌐 Making request to:', directionsUrl.replace(GOOGLE_MAPS_API_KEY, 'API_KEY_HIDDEN'));
    
    const response = await axios.get(directionsUrl);
    const data = response.data;
    
    console.log('📊 Google Maps API response status:', data.status);
    console.log('📊 Number of routes:', data.routes ? data.routes.length : 0);
    
    if (data.status !== 'OK') {
      console.error('❌ Google Maps API error:', data.error_message);
      return res.status(400).json({ 
        error: 'Directions request failed', 
        status: data.status,
        message: data.error_message || 'Unknown error'
      });
    }
    
    // Extract route information and analyze streetlights along each route
    const routes = await Promise.all(data.routes.map(async (route, index) => {
      const leg = route.legs[0];
      const steps = leg.steps.map(step => ({
        startLat: step.start_location.lat,
        startLng: step.start_location.lng,
        endLat: step.end_location.lat,
        endLng: step.end_location.lng,
        instruction: step.html_instructions.replace(/<[^>]*>/g, ''), // Remove HTML tags
        distance: step.distance.text,
        duration: step.duration.text
      }));
      
      // Analyze streetlights along this route
      let streetlightCount = 0;
      let totalWattage = 0;
      
      try {
        // Get streetlights near this route by analyzing the polyline points
        const polylinePoints = decodePolyline(route.overview_polyline.points);
        
        // Create a bounding box around the route
        const lats = polylinePoints.map(p => p[0]);
        const lngs = polylinePoints.map(p => p[1]);
        const minLat = Math.min(...lats) - 0.005;
        const maxLat = Math.max(...lats) + 0.005;
        const minLng = Math.min(...lngs) - 0.005;
        const maxLng = Math.max(...lngs) + 0.005;
        
        // Query Berkeley API for streetlights in this area using SoQL
        console.log(`🔍 Analyzing route ${index + 1} - Bounding box: ${minLat},${minLng} to ${maxLat},${maxLng}`);
        
        const streetlightsData = await fetchBerkeleyData('', { 
          $query: `SELECT * WHERE latitude BETWEEN ${minLat} AND ${maxLat} AND longitude BETWEEN ${minLng} AND ${maxLng}`,
          $limit: 1000
        });
        
        console.log(`💡 Found ${streetlightsData ? streetlightsData.length : 0} streetlights for route ${index + 1}`);
        
        if (streetlightsData && Array.isArray(streetlightsData)) {
          streetlightCount = streetlightsData.length;
          totalWattage = streetlightsData.reduce((sum, light) => sum + (parseInt(light.wattage) || 0), 0);
        }
      } catch (error) {
        console.warn('Error analyzing streetlights for route:', error.message);
      }
      
      const avgWattage = streetlightCount > 0 ? totalWattage / streetlightCount : 0;
      const streetlightScore = streetlightCount * 0.8 + (avgWattage / 10) * 0.2; // Weighted score
      
      return {
        name: `Route ${index + 1}`,
        description: `Google Maps route via ${leg.steps.map(s => s.html_instructions.replace(/<[^>]*>/g, '')).slice(0, 3).join(' → ')}`,
        distance: leg.distance.text,
        duration: leg.duration.text,
        steps: steps,
        polyline: route.overview_polyline.points,
        summary: route.summary,
        streetlights: streetlightCount,
        avgWattage: avgWattage,
        streetlightScore: streetlightScore
      };
    }));
    
    // Sort routes by streetlight score (most streetlights first)
    routes.sort((a, b) => b.streetlightScore - a.streetlightScore);
    
    // Update route names to reflect streetlight ranking
    routes.forEach((route, index) => {
      route.name = `Best Route ${index + 1}`;
      route.description = `${route.description} (${route.streetlights} streetlights)`;
    });
    
    res.json({
      routes: routes,
      status: 'OK'
    });
    
  } catch (error) {
    console.error('Directions API Error:', error.response?.data || error.message);
    res.status(500).json({ 
      error: 'Failed to get directions',
      details: error.response?.data || error.message
    });
  }
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📡 Berkeley Streetlights API integration ready`);
  console.log(`🔗 Health check: http://localhost:${PORT}/api/health`);
  
  if (APP_TOKEN === 'YOUR_APP_TOKEN_HERE') {
    console.log('⚠️  Warning: Please set BERKELEY_APP_TOKEN in your .env file');
  }
});

module.exports = app;
