import React, { useState } from "react";
import { Paper, Typography, TextField, Button, Rating } from "@mui/material";
import "./FeedbackBox.css";

const FeedbackBox = () => {
  const [rating, setRating] = useState(0);
  const [feedback, setFeedback] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    // Here you would typically send the feedback to a server
    console.log({ rating, feedback });
    setRating(0);
    setFeedback("");
  };

  return (
    <Paper className="feedback-box">
      <Typography variant="h6" gutterBottom>
        Area Feedback
      </Typography>
      <form onSubmit={handleSubmit}>
        <div className="rating-container">
          <Typography component="legend">Safety Rating</Typography>
          <Rating
            value={rating}
            onChange={(_, value) => setRating(value)}
            size="large"
          />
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
        <Button
          type="submit"
          variant="contained"
          color="primary"
          fullWidth
          disabled={!rating}
        >
          Submit Feedback
        </Button>
      </form>
    </Paper>
  );
};

export default FeedbackBox;
