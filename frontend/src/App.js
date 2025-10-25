import React, { useState } from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { Box, Container, Paper, Typography } from "@mui/material";
import AddressInput from "./components/AddressInput";
import Map from "./components/Map";
import FriendWatch from "./components/FriendWatch";
import FeedbackBox from "./components/FeedbackBox";
import LocationViewer from "./components/LocationViewer";
import "./App.css";

function App() {
  const [location, setLocation] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleAddressSubmit = async (address) => {
    setIsLoading(true);
    // Simulate API call
    setTimeout(() => {
      setLocation({
        lat: 37.8715,
        lng: -122.273,
      });
      setIsLoading(false);
    }, 1000);
  };

  return (
    <Router>
      <Routes>
        <Route path="/watch/:shareId" element={<LocationViewer />} />
        <Route
          path="/"
          element={
            <Container maxWidth="lg" className="app-container">
              <Paper elevation={3} className="main-content">
                <Box className="header">
                  <Typography variant="h1" component="h1">
                    Safety Dashboard
                  </Typography>
                </Box>
                <Box p={4}>
                  <AddressInput
                    onSubmit={handleAddressSubmit}
                    isLoading={isLoading}
                  />
                </Box>
                <Box
                  display="flex"
                  p={4}
                  gap={4}
                  className="dashboard-content"
                  sx={{
                    backgroundColor: "var(--background-color)",
                    borderRadius: "0 0 12px 12px",
                  }}
                >
                  <Box
                    flex={2}
                    sx={{
                      backgroundColor: "var(--surface-color)",
                      borderRadius: "12px",
                      overflow: "hidden",
                      boxShadow: "0 1px 3px rgba(0,0,0,0.1)",
                    }}
                  >
                    <Map location={location} isLoading={isLoading} />
                  </Box>
                  <Box flex={1} display="flex" flexDirection="column" gap={4}>
                    <FriendWatch />
                    <FeedbackBox />
                  </Box>
                </Box>
              </Paper>
            </Container>
          }
        />
      </Routes>
    </Router>
  );
}

export default App;
