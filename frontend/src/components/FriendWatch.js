import React, { useState, useEffect } from "react";
import {
  Paper,
  Typography,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  CircularProgress,
  Snackbar,
  Alert,
  TextField,
  Box,
} from "@mui/material";
import VisibilityIcon from "@mui/icons-material/Visibility";
import ShareIcon from "@mui/icons-material/Share";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import StopIcon from "@mui/icons-material/Stop";
import { QRCodeSVG } from "qrcode.react";
import { CopyToClipboard } from "react-copy-to-clipboard";
import { db } from "../firebase";
import { ref, set, remove, onDisconnect } from "firebase/database";
import "./FriendWatch.css";

const FriendWatch = () => {
  const [open, setOpen] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [activeSharing, setActiveSharing] = useState(false);
  const [shareLink, setShareLink] = useState("");
  const [location, setLocation] = useState(null);
  const [watchId, setWatchId] = useState(null);
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "success",
  });
  const [recipientName, setRecipientName] = useState("");

  useEffect(() => {
    return () => {
      if (watchId) {
        navigator.geolocation.clearWatch(watchId);
      }
    };
  }, [watchId]);

  const handleClick = () => {
    setOpen(true);
  };

  const handleClose = () => {
    if (!activeSharing) {
      setOpen(false);
      setRecipientName("");
    }
  };

  const generateShareId = () => {
    return `share-${Math.random().toString(36).substring(2, 15)}-${Date.now()}`;
  };

  const generateShareLink = (shareId) => {
    return `${window.location.origin}/watch/${shareId}`;
  };

  const handleShare = () => {
    if (!recipientName.trim()) {
      setSnackbar({
        open: true,
        message: "Please enter recipient's name",
        severity: "error",
      });
      return;
    }

    setSharing(true);
    const shareId = generateShareId();
    const locationRef = ref(db, `locations/${shareId}`);

    if ("geolocation" in navigator) {
      // Request permission and start watching location
      const id = navigator.geolocation.watchPosition(
        (position) => {
          const newLocation = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            timestamp: new Date().toISOString(),
            recipientName: recipientName,
            active: true,
          };
          setLocation(newLocation);

          // Update Firebase with new location
          set(locationRef, newLocation);

          // Set up disconnect cleanup
          onDisconnect(locationRef).remove();

          // Generate sharing link on first location
          if (!shareLink) {
            const link = generateShareLink(shareId);
            setShareLink(link);
            setSharing(false);
            setActiveSharing(true);
          }
        },
        (error) => {
          setSnackbar({
            open: true,
            message: "Error getting location: " + error.message,
            severity: "error",
          });
          setSharing(false);
        },
        {
          enableHighAccuracy: true,
          timeout: 5000,
          maximumAge: 0,
        }
      );
      setWatchId(id);
    } else {
      setSnackbar({
        open: true,
        message: "Geolocation is not supported by your browser",
        severity: "error",
      });
      setSharing(false);
    }
  };

  const handleStopSharing = async () => {
    if (watchId) {
      navigator.geolocation.clearWatch(watchId);
      setWatchId(null);
    }

    // Extract shareId from shareLink
    const shareId = shareLink.split("/").pop();

    // Remove the location data from Firebase
    if (shareId) {
      const locationRef = ref(db, `locations/${shareId}`);
      try {
        await remove(locationRef);
      } catch (error) {
        console.error("Error removing location data:", error);
      }
    }

    setActiveSharing(false);
    setShareLink("");
    setLocation(null);
    setRecipientName("");
    setOpen(false);
    setSnackbar({
      open: true,
      message: "Location sharing stopped",
      severity: "info",
    });
  };

  return (
    <>
      <Paper className="friend-watch">
        <Button
          variant="contained"
          color={activeSharing ? "error" : "primary"}
          startIcon={activeSharing ? <StopIcon /> : <VisibilityIcon />}
          onClick={activeSharing ? handleStopSharing : handleClick}
          fullWidth
        >
          {activeSharing ? "Stop Sharing" : "Friend Watch"}
        </Button>
      </Paper>

      <Dialog
        open={open}
        onClose={handleClose}
        maxWidth="sm"
        fullWidth
        disableEscapeKeyDown={activeSharing}
      >
        <DialogTitle className="dialog-title">
          {activeSharing ? "Sharing Location" : "Friend Watch"}
        </DialogTitle>
        <DialogContent className="dialog-content">
          {!activeSharing ? (
            <>
              <Typography variant="body1" gutterBottom>
                Share your location with trusted friends and family. This
                feature allows them to monitor your journey in real-time.
              </Typography>
              <Typography
                variant="body2"
                color="textSecondary"
                sx={{ mt: 2, mb: 2 }}
              >
                Your location will be shared securely and can be stopped at any
                time.
              </Typography>
              <TextField
                fullWidth
                label="Recipient's Name"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                disabled={sharing}
                placeholder="Enter the name of the person you're sharing with"
                variant="outlined"
                margin="normal"
              />
            </>
          ) : (
            <Box className="sharing-content">
              <Typography variant="body1" gutterBottom>
                Sharing location with: <strong>{recipientName}</strong>
              </Typography>
              {location && (
                <Typography variant="body2" color="textSecondary" gutterBottom>
                  Last update:{" "}
                  {new Date(location.timestamp).toLocaleTimeString()}
                </Typography>
              )}
              <Box className="qr-container">
                <QRCodeSVG value={shareLink} size={200} />
              </Box>
              <TextField
                fullWidth
                value={shareLink}
                variant="outlined"
                margin="normal"
                InputProps={{
                  readOnly: true,
                  endAdornment: (
                    <CopyToClipboard
                      text={shareLink}
                      onCopy={() =>
                        setSnackbar({
                          open: true,
                          message: "Link copied to clipboard!",
                          severity: "success",
                        })
                      }
                    >
                      <Button color="primary" startIcon={<ContentCopyIcon />}>
                        Copy
                      </Button>
                    </CopyToClipboard>
                  ),
                }}
              />
            </Box>
          )}
        </DialogContent>
        <DialogActions className="dialog-actions">
          {!activeSharing && (
            <>
              <Button onClick={handleClose} disabled={sharing}>
                Cancel
              </Button>
              <Button
                variant="contained"
                color="primary"
                onClick={handleShare}
                disabled={sharing}
                startIcon={
                  sharing ? <CircularProgress size={20} /> : <ShareIcon />
                }
              >
                {sharing ? "Starting..." : "Start Sharing"}
              </Button>
            </>
          )}
          {activeSharing && (
            <Button
              variant="contained"
              color="error"
              onClick={handleStopSharing}
              startIcon={<StopIcon />}
              fullWidth
            >
              Stop Sharing
            </Button>
          )}
        </DialogActions>
      </Dialog>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
      >
        <Alert
          onClose={() => setSnackbar({ ...snackbar, open: false })}
          severity={snackbar.severity}
          sx={{ width: "100%" }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </>
  );
};

export default FriendWatch;
