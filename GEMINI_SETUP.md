# Setting Up Google Gemini API

## Step 1: Get Your API Key

1. Go to [Google AI Studio](https://makersuite.google.com/app/apikey)
2. Sign in with your Google account
3. Click "Create API Key"
4. Copy your API key

## Step 2: Configure the App

1. Open `config.js` in the closet-app folder
2. Replace `'YOUR_API_KEY_HERE'` with your actual API key
3. Set `IMAGE_GENERATION_ENABLED: true`

Example:
```javascript
const config = {
    GEMINI_API_KEY: 'AIzaSyA...your-actual-key-here',
    GEMINI_MODEL: 'gemini-1.5-flash', // Vision-capable model
    MAX_IMAGES_PER_REQUEST: 10, // Safe limit for API
    IMAGE_GENERATION_ENABLED: true
};
```

## Step 3: Restart the App

After updating the config, restart the application:
```bash
npm start
```

## How It Works

When you click "Dress Me!", the app now:

1. **Filters your clothing** based on occasion and weather
2. **Selects outfit pieces** from your closet
3. **Converts clothing images to base64** for API transmission
4. **Limits images** to 10 per request (Gemini allows 16 max, we use 10 to be safe)
5. **Sends actual images** of your clothing items to Gemini Vision API
6. **Generates a prompt** using predefined templates:
   - **Occasion-based**: Corporate, Formal, Casual, Workout, or Lounge
   - **Weather-based**: Hot, Normal, Cold, or Very Cold
7. **Gets AI analysis** of the actual clothing items including colors, patterns, and styling
8. **Displays the outfit** with AI-generated styling tips based on the real images

## Predefined Prompts

The app uses smart prompts based on your selections:

### Occasions:
- **Corporate**: "Professional business attire suitable for a corporate office environment"
- **Formal**: "Elegant and sophisticated formal wear perfect for upscale events"
- **Casual**: "Comfortable and stylish casual outfit for everyday activities"
- **Workout**: "Athletic and functional activewear designed for exercise"
- **Lounge**: "Cozy and relaxed loungewear perfect for comfort at home"

### Weather:
- **Hot (80°F+)**: "Light, breathable fabrics"
- **Normal (60-79°F)**: "Comfortable layering options"
- **Cold (38-60°F)**: "Warm layers and coverage"
- **Very Cold (<38°F)**: "Heavy insulation and maximum warmth"

## Security Note

⚠️ **IMPORTANT**: Never commit your `config.js` file with your real API key to version control. It's already added to `.gitignore` to protect your key.

## Image Limits & Smart Selection

**Why 10 images max?**
- Gemini API has a limit of ~16 images per request
- We use 10 to ensure reliability and stay within rate limits
- If your outfit has more than 10 pieces, we prioritize:
  1. Top
  2. Bottom
  3. Dress
  4. Outerwear
  5. Shoes
  6. Accessories
  7. Socks
  8. Underwear

**What if I have more than 10 items?**
- The app automatically selects the most important pieces
- You'll see a note showing how many items were analyzed
- The AI still sees the essential components of your outfit

## Troubleshooting

**API not working?**
- Check that your API key is correct
- Verify `IMAGE_GENERATION_ENABLED` is set to `true`
- Make sure you have internet connection
- Check the console for error messages
- Ensure you're using `gemini-1.5-flash` (vision-capable model)

**No description showing?**
- The app will still work without AI descriptions
- It will show your outfit items in a grid
- Check that you have sufficient API quota
- Verify your images are in supported formats (JPG, PNG, GIF, WebP)

**Images too large?**
- The app automatically handles image encoding
- If you get errors, try uploading smaller image files
- Recommended: Keep images under 5MB each
