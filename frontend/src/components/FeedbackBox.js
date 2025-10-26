import React, { useState } from "react";
import { Paper, Typography, TextField, Button, Rating, Box } from "@mui/material";
import { LightMode, Security } from "@mui/icons-material";
import "./FeedbackBox.css";

const FeedbackBox = ({ location }) => {
  const [rating, setRating] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitError(null);
    setSubmitSuccess(false);

    try {
      if (!location) {
        throw new Error('Please select a location on the map first');
      }

      const response = await fetch('https://stepright-production.up.railway.app/api/feedback', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          rating,
          feedback,
          location
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to submit feedback');
      }

      setRating(0);
      setFeedback("");
      setSubmitSuccess(true);
    } catch (error) {
      console.error('Feedback submission error:', error);
      setSubmitError(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Paper className="feedback-box">
      <Typography variant="h6" gutterBottom>
        Area Feedback
      </Typography>
      <form onSubmit={handleSubmit}>
        <div className="rating-container">
          <Typography component="legend">How safe did you feel in this area?</Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', mt: 1, mb: 1 }}>
            <Typography variant="body2" color="text.secondary" sx={{ mr: 1 }}>
              Unsafe
            </Typography>
            <Rating
              value={rating}
              onChange={(_, value) => setRating(value)}
              size="large"
              icon={<Security sx={{ color: '#4CAF50' }} />}
              emptyIcon={<Security sx={{ color: 'gray' }} />}
            />
            <Typography variant="body2" color="text.secondary" sx={{ ml: 1 }}>
              Very Safe
            </Typography>
          </Box>
        </div>
        <TextField
          multiline
          rows={3}
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          placeholder="Share your experience about this area..."
          fullWidth
          margin="normal"
        />
        <Box sx={{ mt: 2, mb: 2 }}>
          {!location && (
            <Typography color="text.secondary" sx={{ mb: 2 }}>
              ℹ️ Select a location on the map to provide feedback for that area
            </Typography>
          )}
          {submitError && (
            <Typography color="error" sx={{ mt: 2, mb: 2 }}>
              ❌ {submitError}
            </Typography>
          )}
          {submitSuccess && (
            <Typography sx={{ mt: 2, mb: 2, color: '#4CAF50' }}>
              ✅ Thank you for your feedback!
            </Typography>
          )}
        </Box>
        <Button
          type="submit"
          variant="contained"
          color="primary"
          fullWidth
          disabled={!rating || !location || isSubmitting}
          sx={{ mt: 2 }}
        >
          {isSubmitting ? 'Submitting...' : 'Submit Feedback'}
        </Button>
      </form>
    </Paper>
  );
};

export default FeedbackBox;
