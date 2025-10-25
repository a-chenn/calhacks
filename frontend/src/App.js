import React from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { Container } from "@mui/material";
import SimplePathfindingApp from "./components/SimplePathfindingApp";
import LocationViewer from "./components/LocationViewer";
import "./App.css";

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/watch/:shareId" element={<LocationViewer />} />
        <Route
          path="/"
          element={
            <Container maxWidth="xl" className="app-container">
              <SimplePathfindingApp />
            </Container>
          }
        />
      </Routes>
    </Router>
  );
}

export default App;
