import React, { useState, useEffect, useRef } from 'react';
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
  Directions,
  Lightbulb,
  Route,
  MyLocation
} from '@mui/icons-material';
import './GoogleMap.css';

// Google Maps API configuration
const GOOGLE_MAPS_API_KEY = process.env.REACT_APP_GOOGLE_MAPS_API_KEY || 'AIzaSyByxk8xDC3PJ7KYD3XKkKVdcVUqI_iRRiY';

// Backend API base URL
const API_BASE_URL = 'https://stepright-production.up.railway.app';

// Function to calculate distance between two points (in meters)
function calculateDistance(lat1, lng1, lat2, lng2) {
  const R = 6371e3; // Earth's radius in meters
  const φ1 = lat1 * Math.PI/180;
  const φ2 = lat2 * Math.PI/180;
  const Δφ = (lat2-lat1) * Math.PI/180;
  const Δλ = (lng2-lng1) * Math.PI/180;

  const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
          Math.cos(φ1) * Math.cos(φ2) *
          Math.sin(Δλ/2) * Math.sin(Δλ/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

  return R * c; // Distance in meters
}

// Function to count streetlights near a route
function countStreetlightsNearRoute(routePath, streetlights, maxDistanceMeters = 50) {
  let count = 0;
  const nearbyLights = [];
  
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
      nearbyLights.push({
        ...light,
        distance: minDistance
      });
    }
  });
  
  return { count, nearbyLights };
}

// Simple polyline decoder (fallback when geometry library is not available)
function decodePolyline(encoded) {
  console.log('🔧 Decoding polyline with length:', encoded.length);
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

  console.log('🔧 Decoded', points.length, 'points from polyline');
  return points;
}


const GoogleMapComponent = ({ 
  startLocation, 
  endLocation, 
  onLocationSelect,
  streetlights = [],
  routes = [],
  isLoading = false,
  selectedRouteIndex = null
}) => {
  console.log('GoogleMapComponent rendered with streetlights:', streetlights.length);
  
  // Suppress ResizeObserver errors
  useEffect(() => {
    const originalError = console.error;
    console.error = (...args) => {
      if (args[0]?.includes?.('ResizeObserver loop completed with undelivered notifications')) {
        return;
      }
      originalError(...args);
    };
    
    return () => {
      console.error = originalError;
    };
  }, []);
  const mapRef = useRef(null);
  const [map, setMap] = useState(null);
  const [selectedRoute, setSelectedRoute] = useState(null);
  const [streetlightMarkers, setStreetlightMarkers] = useState([]);
  const [startMarker, setStartMarker] = useState(null);
  const [endMarker, setEndMarker] = useState(null);

  // Initialize map
  useEffect(() => {
    console.log('🗺️ Map initialization effect triggered:', {
      mapRef: !!mapRef.current,
      map: !!map,
      google: !!window.google,
      googleMaps: !!(window.google && window.google.maps)
    });
    
    if (mapRef.current && !map && window.google && window.google.maps) {
      console.log('🗺️ Creating Google Map...');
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

      setMap(newMap);
      console.log('🗺️ Google Map created successfully:', newMap);
    } else if (mapRef.current && !map) {
      console.log('⏳ Waiting for Google Maps API to load...', {
        mapRef: !!mapRef.current,
        map: !!map,
        google: !!window.google,
        googleMaps: !!(window.google && window.google.maps)
      });
    }
  }, [map]);

  // Update map when locations change
  useEffect(() => {
    if (map && startLocation && endLocation && window.google && window.google.maps) {
      const bounds = new window.google.maps.LatLngBounds();
      bounds.extend(startLocation);
      bounds.extend(endLocation);
      map.fitBounds(bounds);
    }
  }, [map, startLocation, endLocation]);

  // Display streetlights on map
  useEffect(() => {
    console.log('Streetlights effect triggered:', {
      map: !!map,
      streetlightsCount: streetlights.length,
      streetlights: streetlights.slice(0, 3) // Show first 3 for debugging
    });
    
    if (map && streetlights.length > 0 && window.google && window.google.maps) {
      console.log('Creating streetlight markers...');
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
      console.log('Created', newMarkers.length, 'streetlight markers');
    } else if (streetlights.length === 0) {
      console.log('No streetlights to display');
    } else {
      console.log('Map not ready for streetlights');
    }
  }, [map, streetlights]);

  // Display start and end markers
  useEffect(() => {
    if (map && window.google && window.google.maps) {
      // Clear existing markers
      if (startMarker) startMarker.setMap(null);
      if (endMarker) endMarker.setMap(null);
      
      // Add start marker
      if (startLocation) {
        const newStartMarker = new window.google.maps.Marker({
          position: { lat: startLocation.lat, lng: startLocation.lng },
          map: map,
          icon: {
            path: window.google.maps.SymbolPath.CIRCLE,
            scale: 8,
            fillColor: '#2ecc71', // Green for start
            fillOpacity: 0.8,
            strokeColor: '#27ae60',
            strokeWeight: 3
          },
          title: 'Start Location'
        });
        
        const startInfoWindow = new window.google.maps.InfoWindow({
          content: `
            <div style="padding: 8px;">
              <h4 style="color: #2ecc71; margin: 0 0 8px 0;">Start Location</h4>
              <p style="margin: 0;"><strong>Coordinates:</strong> ${startLocation.lat.toFixed(6)}, ${startLocation.lng.toFixed(6)}</p>
            </div>
          `
        });
        
        newStartMarker.addListener('click', () => {
          startInfoWindow.open(map, newStartMarker);
        });
        
        setStartMarker(newStartMarker);
      }
      
      // Add end marker
      if (endLocation) {
        const newEndMarker = new window.google.maps.Marker({
          position: { lat: endLocation.lat, lng: endLocation.lng },
          map: map,
          icon: {
            path: window.google.maps.SymbolPath.CIRCLE,
            scale: 8,
            fillColor: '#e74c3c', // Red for end
            fillOpacity: 0.8,
            strokeColor: '#c0392b',
            strokeWeight: 3
          },
          title: 'End Location'
        });
        
        const endInfoWindow = new window.google.maps.InfoWindow({
          content: `
            <div style="padding: 8px;">
              <h4 style="color: #e74c3c; margin: 0 0 8px 0;">End Location</h4>
              <p style="margin: 0;"><strong>Coordinates:</strong> ${endLocation.lat.toFixed(6)}, ${endLocation.lng.toFixed(6)}</p>
            </div>
          `
        });
        
        newEndMarker.addListener('click', () => {
          endInfoWindow.open(map, newEndMarker);
        });
        
        setEndMarker(newEndMarker);
      }
    }
    
    // Cleanup function
    return () => {
      if (startMarker) startMarker.setMap(null);
      if (endMarker) endMarker.setMap(null);
    };
  }, [map, startLocation, endLocation]);

  // Display routes on map
  useEffect(() => {
    console.log('Routes effect triggered:', { 
      map: !!map, 
      routesCount: routes.length, 
      routes: routes,
      routesWithPolylines: routes.filter(r => r.polyline && r.polyline.length > 0).length
    });
    
    // Debug: Log each route's polyline status
    routes.forEach((route, index) => {
      console.log(`Route ${index} debug:`, {
        name: route.name,
        hasPolyline: !!route.polyline,
        polylineLength: route.polyline ? route.polyline.length : 0,
        polylinePreview: route.polyline ? route.polyline.substring(0, 20) + '...' : 'none'
      });
    });
    
    if (map && routes.length > 0 && window.google && window.google.maps) {
      // Clear existing routes
      if (window.routePolylines) {
        window.routePolylines.forEach(polyline => polyline.setMap(null));
        window.routePolylines = [];
      }
      
      // Display routes using polylines from backend
      console.log(`About to process ${routes.length} routes`);
      let successfulRoutes = 0;
      let failedRoutes = 0;
      
      routes.forEach((route, index) => {
        console.log(`Processing route ${index}:`, {
          name: route.name,
          hasPolyline: !!route.polyline,
          polylineLength: route.polyline ? route.polyline.length : 0,
          polylinePreview: route.polyline ? route.polyline.substring(0, 50) + '...' : 'none'
        });
        
        if (route.polyline && route.polyline.length > 0) {
          try {
            let decodedPath;
            
            // Try to use Google Maps geometry library first
            if (window.google && window.google.maps && window.google.maps.geometry && window.google.maps.geometry.encoding) {
              decodedPath = window.google.maps.geometry.encoding.decodePath(route.polyline);
              console.log(`Decoded path for route ${index} using geometry library:`, decodedPath.length, 'points');
            } else {
              // Fallback: simple polyline decoder
              console.log(`Route ${index}: Geometry library not available, using fallback decoder`);
              decodedPath = decodePolyline(route.polyline);
              console.log(`Route ${index}: Decoded path using fallback:`, decodedPath.length, 'points');
            }
            
            if (decodedPath.length === 0) {
              console.warn(`Route ${index} decoded to empty path`);
              return;
            }
            
            // Only show this route if it's selected, or if no route is selected (show all)
            const shouldShowRoute = selectedRouteIndex === null || selectedRouteIndex === index;
            
            if (shouldShowRoute) {
              const polyline = new window.google.maps.Polyline({
                path: decodedPath,
                geodesic: true,
                strokeColor: getRouteColor(index),
                strokeOpacity: selectedRouteIndex === index ? 1.0 : 0.8,
                strokeWeight: selectedRouteIndex === index ? 6 : 4,
                map: map
              });

              // Store polyline reference for cleanup
              if (!window.routePolylines) {
                window.routePolylines = [];
              }
              // Count streetlights near this route
              const streetlightCount = countStreetlightsNearRoute(decodedPath, streetlights, 50);
              console.log(`💡 Route ${index} has ${streetlightCount.count} streetlights within 50m`);
              
              window.routePolylines.push(polyline);
              successfulRoutes++;
              console.log(`✅ Successfully added polyline for route ${index}`, {
                color: getRouteColor(index),
                pathLength: decodedPath.length,
                streetlights: streetlightCount.count,
                totalPolylines: window.routePolylines.length
              });
            } else {
              console.log(`🚫 Route ${index} hidden (not selected)`);
            }
          } catch (error) {
            failedRoutes++;
            console.error(`❌ Error decoding polyline for route ${index}:`, error);
          }
        } else {
          failedRoutes++;
          console.log(`❌ Route ${index} has no polyline data or empty polyline`);
        }
      });
      
      console.log(`📊 Route processing summary: ${successfulRoutes} successful, ${failedRoutes} failed out of ${routes.length} total routes`);
      
      // Calculate and display streetlight counts for all routes
      if (successfulRoutes > 0) {
        console.log('💡 Streetlight analysis for all routes:');
        const routeStats = [];
        
        routes.forEach((route, index) => {
          if (route.polyline && route.polyline.length > 0) {
            try {
              let decodedPath;
              if (window.google && window.google.maps && window.google.maps.geometry && window.google.maps.geometry.encoding) {
                decodedPath = window.google.maps.geometry.encoding.decodePath(route.polyline);
              } else {
                decodedPath = decodePolyline(route.polyline);
              }
              
              if (decodedPath.length > 0) {
                const streetlightCount = countStreetlightsNearRoute(decodedPath, streetlights, 50);
                routeStats.push({
                  routeIndex: index,
                  routeName: route.name,
                  streetlightCount: streetlightCount.count,
                  pathLength: decodedPath.length
                });
              }
            } catch (error) {
              console.error(`Error analyzing route ${index}:`, error);
            }
          }
        });
        
        // Sort by streetlight count (highest first)
        routeStats.sort((a, b) => b.streetlightCount - a.streetlightCount);
        
        console.log('🏆 Route ranking by streetlight count (safest first):');
        routeStats.forEach((stat, rank) => {
          console.log(`${rank + 1}. ${stat.routeName}: ${stat.streetlightCount} streetlights (${stat.pathLength} points)`);
        });
        
        if (routeStats.length > 0) {
          console.log(`🥇 Safest route: ${routeStats[0].routeName} with ${routeStats[0].streetlightCount} streetlights`);
        }
      }
    } else if (routes.length === 0) {
      console.log('No routes to display');
    } else {
      console.log('Map not ready yet');
    }
    
    // Cleanup function
    return () => {
      if (window.routePolylines) {
        window.routePolylines.forEach(polyline => polyline.setMap(null));
        window.routePolylines = [];
      }
    };
  }, [map, routes, selectedRouteIndex]);

  const handleRouteSelect = (route) => {
    setSelectedRoute(route);
  };

  const getRouteColor = (index) => {
    const colors = ['#4285F4', '#34A853', '#FBBC04', '#EA4335'];
    return colors[index % colors.length];
  };

  console.log('🎨 GoogleMapComponent rendering, mapRef:', mapRef.current);
  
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


    </Box>
  );
};

const GoogleMap = ({ startLocation, endLocation, onLocationSelect, streetlights = [], routes = [], isLoading = false, selectedRouteIndex = null }) => {
  const [isGoogleMapsLoaded, setIsGoogleMapsLoaded] = useState(false);

  useEffect(() => {
    // Check if Google Maps is already loaded
    if (window.google && window.google.maps) {
      console.log('✅ Google Maps already loaded');
      setIsGoogleMapsLoaded(true);
      return;
    }

    // Wait for Google Maps to load
    const checkGoogleMaps = () => {
      if (window.google && window.google.maps) {
        console.log('✅ Google Maps loaded via script');
        setIsGoogleMapsLoaded(true);
      } else {
        console.log('⏳ Still waiting for Google Maps...');
        setTimeout(checkGoogleMaps, 100);
      }
    };

    checkGoogleMaps();
  }, []);

  if (!isGoogleMapsLoaded) {
    console.log('⏳ Google Maps not loaded yet, showing loading...');
    return <CircularProgress />;
  }

  console.log('✅ Google Maps loaded, rendering map component');
  return (
      <GoogleMapComponent
        startLocation={startLocation}
        endLocation={endLocation}
        onLocationSelect={onLocationSelect}
        streetlights={streetlights}
        routes={routes}
        isLoading={isLoading}
        selectedRouteIndex={selectedRouteIndex}
      />
  );
};

export default GoogleMap;
