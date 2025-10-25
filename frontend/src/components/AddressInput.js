import React, { useState, useEffect } from "react";
import { Paper, IconButton, CircularProgress, Grid } from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import GooglePlacesAutocomplete from "react-google-places-autocomplete";
import "./AddressInput.css";

const AddressInput = ({ onSubmit, isLoading }) => {
  const [startAddress, setStartAddress] = useState("");
  const [endAddress, setEndAddress] = useState(null);
  const [isLoadingLocation, setIsLoadingLocation] = useState(true);

  useEffect(() => {
    // Get user's current location and convert to address
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          try {
            const response = await fetch(
              `https://maps.googleapis.com/maps/api/geocode/json?latlng=${position.coords.latitude},${position.coords.longitude}&key=${process.env.REACT_APP_GOOGLE_MAPS_API_KEY}`
            );
            const data = await response.json();
            if (data.results && data.results[0]) {
              setStartAddress({
                label: data.results[0].formatted_address,
                value: {
                  description: data.results[0].formatted_address,
                  place_id: data.results[0].place_id,
                  structured_formatting: {
                    main_text: data.results[0].formatted_address,
                    secondary_text: "",
                  },
                },
              });
            }
          } catch (error) {
            console.error("Error getting address:", error);
          } finally {
            setIsLoadingLocation(false);
          }
        },
        (error) => {
          console.error("Error getting location:", error);
          setIsLoadingLocation(false);
        }
      );
    } else {
      setIsLoadingLocation(false);
    }
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (startAddress && endAddress && !isLoading) {
      // Extract location data from Google Places result
      const start = {
        address: startAddress.label,
        lat: startAddress.value.terms[0].value,
        lng: startAddress.value.terms[1].value,
      };
      const end = {
        address: endAddress.label,
        lat: endAddress.value.terms[0].value,
        lng: endAddress.value.terms[1].value,
      };
      onSubmit({ start, end });
    }
  };

  return (
    <Paper component="form" onSubmit={handleSubmit} className="address-input">
      <Grid container spacing={2} alignItems="center">
        <Grid item xs={12} sm={5}>
          {isLoadingLocation ? (
            <div className="loading-location">
              <CircularProgress size={20} />
              <span>Getting your location...</span>
            </div>
          ) : (
            <GooglePlacesAutocomplete
              apiKey={process.env.REACT_APP_GOOGLE_MAPS_API_KEY}
              selectProps={{
                value: startAddress,
                onChange: setStartAddress,
                placeholder: "Starting address...",
                isDisabled: isLoading,
                className: "google-places-autocomplete",
                isClearable: true,
                styles: {
                  control: (provided) => ({
                    ...provided,
                    border: "none",
                    boxShadow: "none",
                    "&:hover": {
                      border: "none",
                    },
                  }),
                  option: (provided) => ({
                    ...provided,
                    fontSize: "14px",
                    padding: "8px 12px",
                  }),
                },
              }}
            />
          )}
        </Grid>
        <Grid item xs={12} sm={5}>
          <GooglePlacesAutocomplete
            apiKey={process.env.REACT_APP_GOOGLE_MAPS_API_KEY}
            selectProps={{
              value: endAddress,
              onChange: setEndAddress,
              placeholder: "Destination address...",
              isDisabled: isLoading,
              className: "google-places-autocomplete",
              isClearable: true,
              styles: {
                control: (provided) => ({
                  ...provided,
                  border: "none",
                  boxShadow: "none",
                  "&:hover": {
                    border: "none",
                  },
                }),
                option: (provided) => ({
                  ...provided,
                  fontSize: "14px",
                  padding: "8px 12px",
                }),
              },
            }}
          />
        </Grid>
        <Grid item xs={12} sm={2}>
          {isLoading && (
            <CircularProgress size={20} className="loading-indicator" />
          )}
          <IconButton
            type="submit"
            aria-label="search"
            disabled={isLoading || !startAddress || !endAddress}
            className="search-button"
          >
            <SearchIcon />
          </IconButton>
        </Grid>
      </Grid>
    </Paper>
  );
};

export default AddressInput;
