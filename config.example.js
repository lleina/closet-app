// Configuration file for API keys and settings
// IMPORTANT: Copy this file to config.js and add your actual API key

const config = {
    // Get your API key from: https://makersuite.google.com/app/apikey
    GEMINI_API_KEY: 'YOUR_API_KEY_HERE',
    
    // Model settings
    GEMINI_MODEL: 'gemini-2.5-flash-image', // Image generation model (requires billing enabled)
    
    // Image settings
    MAX_IMAGES_PER_REQUEST: 10, // Gemini allows up to 16, but we'll use 10 to be safe
    IMAGE_GENERATION_ENABLED: true // Set to true once you add your API key
};

module.exports = config;
