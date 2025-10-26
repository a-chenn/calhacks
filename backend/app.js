const express = require('express');
const cors = require('cors');
const axios = require('axios');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors({
  origin: process.env.NODE_ENV === 'production' 
    ? [
        'https://frontend-jg8ucnn4d-rheas-projects-b36a9f3c.vercel.app',
        'https://step-right.vercel.app',
        'https://calhacks-1.vercel.app',
        'https://calhacks-1-frontend.vercel.app'
        // Add your custom domain later: 'https://yourdomain.com'
      ] 
    : 'http://localhost:3000',
  methods: ['GET', 'POST'],
  credentials: true
}));
app.use(express.json());

  // Health check endpoint for Railway
  app.get('/health', (req, res) => {
    res.status(200).json({ 
      status: 'OK', 
      timestamp: new Date().toISOString(),
      uptime: process.uptime()
    });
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

  // User experience reporting endpoint
  app.post('/api/experience-report', async (req, res) => {
    try {
      const { street, location, safetyRating, comments, lat, lng, timestamp } = req.body;
      
      console.log('📝 New experience report:', { street, location, safetyRating, comments });
      
      // Validate required fields
      if (!street || !safetyRating || safetyRating < 1 || safetyRating > 10) {
        return res.status(400).json({ 
          error: 'Missing required fields: street and safetyRating (1-10)' 
        });
      }
      
      // Store the report (in a real app, you'd save to a database)
      const report = {
        id: Date.now().toString(),
        street: street.trim(),
        location: location ? location.trim() : null,
        safetyRating: parseInt(safetyRating),
        comments: comments ? comments.trim() : null,
        lat: lat ? parseFloat(lat) : null,
        lng: lng ? parseFloat(lng) : null,
        timestamp: timestamp || new Date().toISOString(),
        ip: req.ip || req.connection.remoteAddress
      };
      
      // For now, just log it (in production, save to database)
      console.log('✅ Experience report saved:', report);
      
      res.json({
        success: true,
        message: 'Thank you for your safety report!',
        reportId: report.id
      });
      
    } catch (error) {
      console.error('Error saving experience report:', error);
      res.status(500).json({ 
        error: 'Failed to save experience report',
        details: error.message
      });
    }
  });

  // Get experience reports for a specific area
  app.get('/api/experience-reports', async (req, res) => {
    try {
      const { lat, lng, radius = 0.01, street } = req.query;
      
      // In a real app, you'd query a database
      // For now, return mock data based on the query
      const mockReports = [
        {
          id: '1',
          street: 'Telegraph Ave',
          location: 'Near UC Berkeley',
          safetyRating: 7,
          comments: 'Well-lit area with good foot traffic',
          lat: 37.8685,
          lng: -122.2595,
          timestamp: new Date(Date.now() - 86400000).toISOString()
        },
        {
          id: '2', 
          street: 'Shattuck Ave',
          location: 'Downtown Berkeley',
          safetyRating: 8,
          comments: 'Very safe, lots of streetlights',
          lat: 37.8703,
          lng: -122.2708,
          timestamp: new Date(Date.now() - 172800000).toISOString()
        },
        {
          id: '3',
          street: 'University Ave',
          location: 'Near BART station',
          safetyRating: 6,
          comments: 'Some areas could use more lighting',
          lat: 37.8709,
          lng: -122.2730,
          timestamp: new Date(Date.now() - 259200000).toISOString()
        }
      ];
      
      let filteredReports = mockReports;
      
      // Filter by street if provided
      if (street) {
        filteredReports = mockReports.filter(report => 
          report.street.toLowerCase().includes(street.toLowerCase())
        );
      }
      
      // Filter by location if provided
      if (lat && lng) {
        const centerLat = parseFloat(lat);
        const centerLng = parseFloat(lng);
        const searchRadius = parseFloat(radius);
        
        filteredReports = filteredReports.filter(report => {
          if (!report.lat || !report.lng) return false;
          
          const distance = Math.sqrt(
            Math.pow(report.lat - centerLat, 2) + 
            Math.pow(report.lng - centerLng, 2)
          );
          
          return distance <= searchRadius;
        });
      }
      
      // Calculate average safety rating
      const avgRating = filteredReports.length > 0 
        ? filteredReports.reduce((sum, report) => sum + report.safetyRating, 0) / filteredReports.length
        : 0;
      
      res.json({
        reports: filteredReports,
        averageRating: Math.round(avgRating * 10) / 10,
        totalReports: filteredReports.length
      });
      
    } catch (error) {
      console.error('Error fetching experience reports:', error);
      res.status(500).json({ 
        error: 'Failed to fetch experience reports',
        details: error.message
      });
    }
  });

  // Geocode addresses to coordinates
  app.post('/api/geocode', async (req, res) => {
    try {
      const { address } = req.body;
      
      if (!address) {
        return res.status(400).json({ error: 'Address is required' });
      }
      
      if (!GOOGLE_MAPS_API_KEY) {
        return res.status(500).json({ error: 'Google Maps API key not configured' });
      }
      
      const geocodeUrl = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${GOOGLE_MAPS_API_KEY}`;
      
      console.log('🌍 Geocoding address:', address);
      
      const response = await axios.get(geocodeUrl);
      const data = response.data;
      
      if (data.status !== 'OK' || !data.results || data.results.length === 0) {
        return res.status(400).json({ 
          error: 'Address not found',
          details: data.status 
        });
      }
      
      const result = data.results[0];
      const location = result.geometry.location;
      
      res.json({
        lat: location.lat,
        lng: location.lng,
        formatted_address: result.formatted_address,
        status: 'OK'
      });
      
    } catch (error) {
      console.error('Geocoding Error:', error.response?.data || error.message);
      res.status(500).json({ 
        error: 'Failed to geocode address',
        details: error.response?.data || error.message
      });
    }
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
      
      // Use Google Maps Routes API for better alternative route support
      const routesUrl = `https://routes.googleapis.com/directions/v2:computeRoutes`;
      
      // Try multiple requests with different waypoints to force more alternative routes
      const requests = [];
      
      // Request 1: Direct route
      requests.push({
        origin: {
          location: {
            latLng: {
              latitude: startLat,
              longitude: startLng
            }
          }
        },
        destination: {
          location: {
            latLng: {
              latitude: endLat,
              longitude: endLng
            }
          }
        },
        travelMode: "WALK",
        computeAlternativeRoutes: true,
        routeModifiers: {
          avoidTolls: false,
          avoidFerries: false
        },
        languageCode: "en-US",
        units: "IMPERIAL"
      });
      
      // Request 2: Route via north waypoint
      const northLat = startLat + (endLat - startLat) * 0.3 + 0.002;
      const northLng = startLng + (endLng - startLng) * 0.3;
      requests.push({
        origin: {
          location: {
            latLng: {
              latitude: startLat,
              longitude: startLng
            }
          }
        },
        destination: {
          location: {
            latLng: {
              latitude: endLat,
              longitude: endLng
            }
          }
        },
        intermediates: [{
          location: {
            latLng: {
              latitude: northLat,
              longitude: northLng
            }
          }
        }],
        travelMode: "WALK",
        computeAlternativeRoutes: true,
        routeModifiers: {
          avoidTolls: false,
          avoidFerries: false
        },
        languageCode: "en-US",
        units: "IMPERIAL"
      });
      
      // Request 3: Route via south waypoint
      const southLat = startLat + (endLat - startLat) * 0.7 - 0.002;
      const southLng = startLng + (endLng - startLng) * 0.7;
      requests.push({
        origin: {
          location: {
            latLng: {
              latitude: startLat,
              longitude: startLng
            }
          }
        },
        destination: {
          location: {
            latLng: {
              latitude: endLat,
              longitude: endLng
            }
          }
        },
        intermediates: [{
          location: {
            latLng: {
              latitude: southLat,
              longitude: southLng
            }
          }
        }],
        travelMode: "WALK",
        computeAlternativeRoutes: true,
        routeModifiers: {
          avoidTolls: false,
          avoidFerries: false
        },
        languageCode: "en-US",
        units: "IMPERIAL"
      });
      
      // Request 4: Route via east waypoint
      const eastLat = startLat + (endLat - startLat) * 0.5;
      const eastLng = startLng + (endLng - startLng) * 0.5 + 0.003;
      requests.push({
        origin: {
          location: {
            latLng: {
              latitude: startLat,
              longitude: startLng
            }
          }
        },
        destination: {
          location: {
            latLng: {
              latitude: endLat,
              longitude: endLng
            }
          }
        },
        intermediates: [{
          location: {
            latLng: {
              latitude: eastLat,
              longitude: eastLng
            }
          }
        }],
        travelMode: "WALK",
        computeAlternativeRoutes: true,
        routeModifiers: {
          avoidTolls: false,
          avoidFerries: false
        },
        languageCode: "en-US",
        units: "IMPERIAL"
      });
      
      // Request 5: Route via west waypoint
      const westLat = startLat + (endLat - startLat) * 0.5;
      const westLng = startLng + (endLng - startLng) * 0.5 - 0.003;
      requests.push({
        origin: {
          location: {
            latLng: {
              latitude: startLat,
              longitude: startLng
            }
          }
        },
        destination: {
          location: {
            latLng: {
              latitude: endLat,
              longitude: endLng
            }
          }
        },
        intermediates: [{
          location: {
            latLng: {
              latitude: westLat,
              longitude: westLng
            }
          }
        }],
        travelMode: "WALK",
        computeAlternativeRoutes: true,
        routeModifiers: {
          avoidTolls: false,
          avoidFerries: false
        },
        languageCode: "en-US",
        units: "IMPERIAL"
      });
      
      console.log('🌐 Making multiple Routes API requests to force alternatives');
      
      // Make all requests and collect unique routes
      const allRoutes = [];
      const seenPolylines = new Set();
      
      for (let i = 0; i < requests.length; i++) {
        try {
          console.log(`📋 Making request ${i + 1}/${requests.length}`);
          const response = await axios.post(routesUrl, requests[i], {
            headers: {
              'Content-Type': 'application/json',
              'X-Goog-Api-Key': GOOGLE_MAPS_API_KEY,
              'X-Goog-FieldMask': 'routes.duration,routes.distanceMeters,routes.polyline,routes.routeLabels,routes.legs.steps'
            }
          });
          
          const data = response.data;
          console.log(`📊 Request ${i + 1} returned ${data.routes ? data.routes.length : 0} routes`);
          
          if (data.routes && data.routes.length > 0) {
            data.routes.forEach(route => {
              const polyline = route.polyline ? route.polyline.encodedPolyline : '';
              if (polyline && !seenPolylines.has(polyline)) {
                seenPolylines.add(polyline);
                allRoutes.push({
                  ...route,
                  requestIndex: i + 1
                });
              }
            });
          }
        } catch (error) {
          console.log(`⚠️ Request ${i + 1} failed:`, error.response?.data?.error?.message || error.message);
        }
      }
      
      console.log(`📊 Total unique routes found: ${allRoutes.length}`);
      
      if (allRoutes.length === 0) {
        console.error('❌ No routes found from any request');
        return res.status(400).json({
          error: 'No routes found',
          message: 'Routes API returned no viable routes from any request'
        });
      }
      
      // Process all unique routes
      const finalRoutes = allRoutes.map((route, index) => {
        const leg = route.legs && route.legs[0];
        if (!leg) {
          console.error(`Route ${index + 1} has no legs`);
          return null;
        }
        
        const steps = leg.steps ? leg.steps.map(step => ({
          startLat: step.startLocation ? step.startLocation.latLng.latitude : 0,
          startLng: step.startLocation ? step.startLocation.latLng.longitude : 0,
          endLat: step.endLocation ? step.endLocation.latLng.latitude : 0,
          endLng: step.endLocation ? step.endLocation.latLng.longitude : 0,
          instruction: step.navigationInstruction ? step.navigationInstruction.instructions : 'Continue straight',
          distance: step.distanceMeters ? `${Math.round(step.distanceMeters * 0.000621371 * 100) / 100} mi` : 'Unknown',
          duration: step.staticDuration ? `${Math.round(step.staticDuration.replace('s', '') / 60)} mins` : 'Unknown'
        })) : [];

        // Convert duration from seconds to readable format
        const durationSeconds = route.duration ? parseInt(route.duration.replace('s', '')) : 0;
        const durationMinutes = Math.round(durationSeconds / 60);

        // Convert distance from meters to miles
        const distanceMeters = route.distanceMeters || 0;
        const distanceMiles = Math.round(distanceMeters * 0.000621371 * 100) / 100;
        
        return {
          name: `Route ${index + 1}`,
          distance: `${distanceMiles} mi`,
          duration: `${durationMinutes} mins`,
          steps: steps,
          polyline: route.polyline ? route.polyline.encodedPolyline : '',
          summary: route.routeLabels ? route.routeLabels[0] : 'Routes API Route',
          streetlights: 0, // Not counting streetlights for now
          safetyScore: 5.0, // Default score
          debugInfo: {
            routesApiRoute: {
              routeLabels: route.routeLabels,
              duration: route.duration,
              distanceMeters: route.distanceMeters,
              polyline: route.polyline ? route.polyline.encodedPolyline.substring(0, 50) + '...' : 'none',
              legs: route.legs ? route.legs.length : 0,
              requestIndex: route.requestIndex
            }
          }
        };
      }).filter(route => route !== null);
      
      console.log(`✅ Using ${finalRoutes.length} unique routes from multiple Google Maps Routes API requests`);
      
      // Sort routes by safety score (highest first)
      finalRoutes.sort((a, b) => b.safetyScore - a.safetyScore);
      
      // Update route names to reflect safety ranking
      finalRoutes.forEach((route, index) => {
        route.name = `Route ${index + 1}`;
      });
      
      res.json({
        routes: finalRoutes,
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

  // Get coordinates from place ID
  app.post('/api/place-details', async (req, res) => {
    try {
      const { placeId } = req.body;
      
      if (!placeId) {
        return res.status(400).json({ error: 'Place ID is required' });
      }

      const response = await axios.get(
        `https://maps.googleapis.com/maps/api/place/details/json?place_id=${placeId}&fields=geometry&key=${process.env.GOOGLE_MAPS_API_KEY}`
      );

      if (response.data.result && response.data.result.geometry && response.data.result.geometry.location) {
        res.json({
          lat: response.data.result.geometry.location.lat,
          lng: response.data.result.geometry.location.lng
        });
      } else {
        res.status(404).json({ error: 'Coordinates not found for this place ID' });
      }
    } catch (error) {
      console.error('Place Details API Error:', error.response?.data || error.message);
      res.status(500).json({ 
        error: 'Failed to get place details',
        details: error.response?.data || error.message
      });
    }
  });

  // 404 handler
  app.use((req, res) => {
    res.status(404).json({ error: 'Route not found' });
  });

  // Start server
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Server running on port ${PORT}`);
  });

  // Export for Vercel
  module.exports = app;

  import { spawn } from "child_process";
import path from "path";
import axios from "axios";

// === new route for safest route computation ===
app.post("/api/safest-route", async (req, res) => {
  try {
    const { startAddress, endAddress } = req.body;
    if (!startAddress || !endAddress) {
      return res.status(400).json({ error: "Start and end addresses are required" });
    }

    // 1️⃣ Geocode both addresses
    const geocode = async (address) => {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
        address
      )}&key=${GOOGLE_MAPS_API_KEY}`;
      const response = await axios.get(url);
      if (!response.data.results?.length) throw new Error(`Could not geocode ${address}`);
      const loc = response.data.results[0].geometry.location;
      return { lat: loc.lat, lon: loc.lng };
    };

    const start = await geocode(startAddress);
    const end = await geocode(endAddress);

    console.log("📍 Start:", start, "End:", end);

    // 2️⃣ Call preprocess.py
    const pythonPath = path.join(process.cwd(), "preprocess.py");
    const args = [
      "--crime-shp", path.join(process.cwd(), "crime_data.shp"),
      "--streetlights-csv", path.join(process.cwd(), "streetlights.csv"),
      "--start-lat", start.lat,
      "--start-lon", start.lon,
      "--end-lat", end.lat,
      "--end-lon", end.lon,
      "--out-dir", path.join(process.cwd(), "output")
    ];

    console.log("🚀 Running Python script:", pythonPath, args);

    const py = spawn("python3", [pythonPath, ...args]);

    let output = "";
    let errors = "";

    py.stdout.on("data", (data) => {
      output += data.toString();
      console.log(data.toString());
    });

    py.stderr.on("data", (data) => {
      errors += data.toString();
      console.error(data.toString());
    });

    py.on("close", async (code) => {
      if (code !== 0) {
        console.error("Python failed:", errors);
        return res.status(500).json({ error: "Python script error", details: errors });
      }

      try {
        // 3️⃣ Read safest_route.json generated by Python
        const routeFile = path.join(process.cwd(), "output", "safest_route.json");
        const fs = await import("fs/promises");
        const data = await fs.readFile(routeFile, "utf-8");
        const route = JSON.parse(data);
        return res.json({ start, end, route });
      } catch (err) {
        console.error("Failed to read safest_route.json:", err);
        return res.status(500).json({ error: "Could not read output from Python" });
      }
    });

  } catch (err) {
    console.error("Error in /api/safest-route:", err);
    res.status(500).json({ error: "Internal server error", details: err.message });
  }
});

