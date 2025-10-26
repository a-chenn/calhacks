const fs = require('fs').promises;
const path = require('path');

const FEEDBACK_FILE = path.join(__dirname, 'data', 'feedback.json');

// Ensure the data directory exists
const ensureDataDir = async () => {
  const dir = path.dirname(FEEDBACK_FILE);
  try {
    await fs.access(dir);
  } catch {
    await fs.mkdir(dir, { recursive: true });
  }
};

// Load feedback from file
const loadFeedback = async () => {
  try {
    await ensureDataDir();
    const data = await fs.readFile(FEEDBACK_FILE, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    if (error.code === 'ENOENT') {
      // If file doesn't exist, create it with empty array
      await fs.writeFile(FEEDBACK_FILE, '[]');
      return [];
    }
    throw error;
  }
};

// Save feedback to file
const saveFeedback = async (feedback) => {
  await ensureDataDir();
  await fs.writeFile(FEEDBACK_FILE, JSON.stringify(feedback, null, 2));
};

// Function to add new feedback
const addFeedback = async (feedback) => {
  const feedbackStore = await loadFeedback();
  
  feedback.id = Date.now(); // Simple unique ID
  feedback.timestamp = new Date().toISOString();
  feedbackStore.push(feedback);
  
  await saveFeedback(feedbackStore);
  return feedback;
};

// Function to get all feedback
const getAllFeedback = async () => {
  return await loadFeedback();
};

// Function to get feedback by location (within a radius)
const getFeedbackByLocation = async (lat, lng, radiusKm = 0.5) => {
  const feedbackStore = await loadFeedback();
  return feedbackStore.filter(feedback => {
    const distance = calculateDistance(
      lat,
      lng,
      feedback.location.lat,
      feedback.location.lng
    );
    return distance <= radiusKm;
  });
};

// Helper function to calculate distance between two points
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Radius of the earth in km
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);
  const a =
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c; // Distance in km
}

function deg2rad(deg) {
  return deg * (Math.PI/180);
}

module.exports = {
  addFeedback,
  getAllFeedback,
  getFeedbackByLocation
};