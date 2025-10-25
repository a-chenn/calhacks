import React, { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { Typography, Paper, Alert } from "@mui/material";
import { db } from "../firebase";
import { ref, onValue } from "firebase/database";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import "./LocationViewer.css";

const LocationViewer = () => {
  const { shareId } = useParams();
  const [location, setLocation] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!shareId) {
      setError("No sharing ID provided");
      return;
    }

    const locationRef = ref(db, `locations/${shareId}`);
    const unsubscribe = onValue(locationRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        setLocation(data);
        setError(null);
      } else {
        setError("Location sharing has ended or is invalid");
        setLocation(null);
      }
    });

    // Cleanup subscription
    return () => unsubscribe();
  }, [shareId]);

  if (error) {
    return (
      <Alert severity="error" sx={{ margin: 2 }}>
        {error}
      </Alert>
    );
  }

  if (!location) {
    return (
      <Paper sx={{ padding: 2, margin: 2 }}>
        <Typography>Loading shared location...</Typography>
      </Paper>
    );
  }

  return (
    <div className="location-viewer">
      <Paper className="viewer-header">
        <Typography variant="h6">
          Viewing {location.recipientName}'s Location
        </Typography>
        <Typography variant="body2" color="textSecondary">
          Last update: {new Date(location.timestamp).toLocaleTimeString()}
        </Typography>
      </Paper>

      <MapContainer
        center={[location.lat, location.lng]}
        zoom={15}
        className="viewer-map"
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />
        <Marker position={[location.lat, location.lng]}>
          <Popup>
            <Typography variant="body2">
              {location.recipientName}'s current location
              <br />
              Updated: {new Date(location.timestamp).toLocaleTimeString()}
            </Typography>
          </Popup>
        </Marker>
      </MapContainer>
    </div>
  );
};

export default LocationViewer;
