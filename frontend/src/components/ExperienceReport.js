import React, { useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  TextField,
  Button,
  Slider,
  Alert,
  Chip,
  Grid,
  Rating,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  CircularProgress
} from '@mui/material';
import {
  Report,
  Star,
  LocationOn,
  Send
} from '@mui/icons-material';

const ExperienceReport = ({ onReportSubmit }) => {
  const [formData, setFormData] = useState({
    street: '',
    location: '',
    safetyRating: 5,
    comments: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState(null);

  const handleInputChange = (field) => (event) => {
    setFormData(prev => ({
      ...prev,
      [field]: event.target.value
    }));
  };

  const handleRatingChange = (event, newValue) => {
    setFormData(prev => ({
      ...prev,
      safetyRating: newValue
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.street.trim()) {
      setSubmitStatus({ type: 'error', message: 'Please enter a street name' });
      return;
    }

    setIsSubmitting(true);
    setSubmitStatus(null);

    try {
      const response = await fetch('https://stepright-production.up.railway.app/api/experience-report', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          street: formData.street,
          location: formData.location,
          safetyRating: formData.safetyRating,
          comments: formData.comments,
          timestamp: new Date().toISOString()
        }),
      });

      const result = await response.json();

      if (response.ok) {
        setSubmitStatus({ 
          type: 'success', 
          message: result.message || 'Thank you for your safety report!' 
        });
        
        // Reset form
        setFormData({
          street: '',
          location: '',
          safetyRating: 5,
          comments: ''
        });

        // Notify parent component
        if (onReportSubmit) {
          onReportSubmit(result);
        }
      } else {
        setSubmitStatus({ 
          type: 'error', 
          message: result.error || 'Failed to submit report' 
        });
      }
    } catch (error) {
      setSubmitStatus({ 
        type: 'error', 
        message: 'Network error. Please try again.' 
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const getRatingLabel = (rating) => {
    const labels = {
      1: 'Very Unsafe',
      2: 'Unsafe', 
      3: 'Somewhat Unsafe',
      4: 'Below Average',
      5: 'Average',
      6: 'Above Average',
      7: 'Safe',
      8: 'Very Safe',
      9: 'Extremely Safe',
      10: 'Perfectly Safe'
    };
    return labels[rating] || 'Unknown';
  };

  const getRatingColor = (rating) => {
    if (rating <= 3) return 'error';
    if (rating <= 6) return 'warning';
    return 'success';
  };

  return (
    <Card sx={{ mb: 3 }}>
      <CardContent>
        <Typography variant="h6" gutterBottom sx={{ display: 'flex', alignItems: 'center' }}>
          <Report sx={{ mr: 1, color: 'primary' }} />
          Report Your Experience
        </Typography>
        
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          Help others by sharing your safety experience on Berkeley streets. Your input helps build a community safety map.
        </Typography>

        <Box component="form" onSubmit={handleSubmit}>
          <Grid container spacing={3}>
            {/* Street Name */}
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Street Name *"
                value={formData.street}
                onChange={handleInputChange('street')}
                placeholder="e.g., Telegraph Ave, Shattuck Ave"
                required
                disabled={isSubmitting}
              />
            </Grid>

            {/* Location */}
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Specific Location (Optional)"
                value={formData.location}
                onChange={handleInputChange('location')}
                placeholder="e.g., Near UC Berkeley, Downtown"
                disabled={isSubmitting}
              />
            </Grid>

            {/* Safety Rating */}
            <Grid item xs={12}>
              <Typography variant="subtitle2" gutterBottom>
                How safe did you feel? *
              </Typography>
              <Box sx={{ px: 2 }}>
                <Rating
                  value={formData.safetyRating}
                  onChange={handleRatingChange}
                  max={10}
                  size="large"
                  disabled={isSubmitting}
                />
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 1 }}>
                  <Typography variant="caption" color="text.secondary">
                    1 - Very Unsafe
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    10 - Perfectly Safe
                  </Typography>
                </Box>
                <Box sx={{ mt: 1, textAlign: 'center' }}>
                  <Chip
                    label={`${formData.safetyRating}/10 - ${getRatingLabel(formData.safetyRating)}`}
                    color={getRatingColor(formData.safetyRating)}
                    variant="outlined"
                  />
                </Box>
              </Box>
            </Grid>

            {/* Comments */}
            <Grid item xs={12}>
              <TextField
                fullWidth
                multiline
                rows={3}
                label="Additional Comments (Optional)"
                value={formData.comments}
                onChange={handleInputChange('comments')}
                placeholder="Share details about lighting, foot traffic, time of day, or other safety factors..."
                disabled={isSubmitting}
              />
            </Grid>

            {/* Submit Button */}
            <Grid item xs={12}>
              <Button
                type="submit"
                variant="contained"
                startIcon={isSubmitting ? <CircularProgress size={20} /> : <Send />}
                disabled={isSubmitting || !formData.street.trim()}
                fullWidth
                sx={{ py: 1.5 }}
              >
                {isSubmitting ? 'Submitting...' : 'Submit Safety Report'}
              </Button>
            </Grid>

            {/* Status Message */}
            {submitStatus && (
              <Grid item xs={12}>
                <Alert 
                  severity={submitStatus.type}
                  onClose={() => setSubmitStatus(null)}
                >
                  {submitStatus.message}
                </Alert>
              </Grid>
            )}
          </Grid>
        </Box>

        {/* Privacy Note */}
        <Box sx={{ mt: 2, p: 2, bgcolor: 'grey.50', borderRadius: 1 }}>
          <Typography variant="caption" color="text.secondary">
            <strong>Privacy:</strong> Your report is anonymous and helps improve community safety. 
            No personal information is collected or stored.
          </Typography>
        </Box>
      </CardContent>
    </Card>
  );
};

export default ExperienceReport;
