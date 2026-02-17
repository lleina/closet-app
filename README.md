# AI-Powered Virtual Closet Application

> **An intelligent fashion assistant combining computer vision, multi-modal AI, and custom ML algorithms**

[![ML Pipeline](https://img.shields.io/badge/ML-Multi--Modal%20AI-blue)]()
[![TensorFlow.js](https://img.shields.io/badge/TensorFlow.js-Custom%20Models-orange)]()
[![Gemini API](https://img.shields.io/badge/Gemini-Vision%20%2B%20Language-green)]()

## 🤖 AI/ML Features

### Multi-Modal AI Pipeline
- **Automated Classification**: Multi-label image classification using Gemini Vision API
  - 8 clothing categories • 4 weather conditions • 5+ formality levels
- **Context-Aware Generation**: Intelligent outfit recommendations based on occasion and weather
- **Vision + Language Models**: Two-phase analysis for detailed attribute extraction
- **Custom ML Algorithms**: TensorFlow.js-powered color similarity and harmony analysis

### Production ML Engineering
- **Comprehensive Metrics Tracking**: Real-time performance monitoring and analytics
- **Error Handling & Fallbacks**: Robust system with graceful degradation
- **Prompt Engineering**: Structured prompts with few-shot learning
- **Performance Optimization**: Caching, batching, and intelligent rate limiting

### Advanced Features
- **Color Harmony Scoring**: ML-based outfit compatibility analysis
- **Similarity Search**: Find matching items using color histograms and cosine similarity
- **Dominant Color Extraction**: Automatic color palette identification
- **Model Versioning**: Track and compare different AI model performances

**Technical Stack**: Gemini Vision API • Gemini Language Models • TensorFlow.js • Electron • Node.js

## Features

- **Closet Management**: Upload and organize your clothing items with automatic categorization
- **Outfit Generation**: Get outfit suggestions based on occasion and weather
- **Personal Mirror**: Upload your photo to see how outfits look on you (or use the default model)
- **Drag & Drop**: Easily customize generated outfits by dragging items to the mirror
- **Persistent Storage**: All your clothing items are saved locally on your PC

## Installation

### Prerequisites
- Node.js 16+ (includes npm)
- Google Gemini API key ([Get one here](https://makersuite.google.com/app/apikey))

### Install Dependencies

```bash
npm install
```

This will install:
- `@google/generative-ai` - Gemini API SDK
- `@tensorflow/tfjs-node` - TensorFlow.js for custom ML algorithms
- `electron` - Desktop application framework

### Configure API Key

1. Copy the example config file:
```bash
cp config.example.js config.js
```

2. Open `config.js`
3. Replace `'YOUR_API_KEY_HERE'` with your actual Gemini API key
4. The file is already in `.gitignore` to protect your API key

```javascript
const config = {
    GEMINI_API_KEY: 'YOUR-ACTUAL-KEY-HERE',
    GEMINI_MODEL: 'gemini-2.5-flash-image',
    MAX_IMAGES_PER_REQUEST: 10,
    IMAGE_GENERATION_ENABLED: true
};
```

## Running the Application

To start the application in development mode:
```bash
npm start
```

To start with developer tools open:
```bash
npm run dev
```

## How to Use

1. **Add Clothing Items**: Click the "+" button in the closet frame to upload pictures of your clothes
2. **Categorize Items**: Select the appropriate category (Top, Bottom, Dress, etc.) for each uploaded item
3. **Select Filters**: Choose an occasion (Corporate Casual, Formal Party, etc.) and weather condition
4. **Generate Outfit**: Click "Dress Me!" to get an outfit suggestion
5. **Customize**: Drag items from your closet to the mirror to swap pieces in the outfit
6. **Profile Picture**: Click the person icon to upload your photo (optional)

## Technology Stack

### AI/ML Components
- **Google Gemini Vision API** - Multi-label image classification and analysis
- **Google Gemini Language Models** - Context-aware outfit generation
- **TensorFlow.js (tfjs-node)** - Custom color similarity algorithms
  - Color histogram extraction
  - Cosine similarity matching
  - Outfit harmony scoring

### Application Framework
- **Electron** - Cross-platform desktop application framework
- **Node.js** - Backend AI orchestration and data processing
- **HTML/CSS/JavaScript** - Modern, responsive user interface

---

## 📁 Project Structure & ML Components

```
closet-app/
├── main.js                 # ML orchestration layer & IPC handlers
├── ml-metrics.js           # Comprehensive metrics tracking system
├── color-similarity.js     # TensorFlow.js color analysis engine
├── app.js                  # UI logic and state management
├── config.example.js       # Template for API configuration
├── config.js               # ML configuration (API keys - gitignored)
├── ML_ARCHITECTURE.md      # Detailed ML pipeline documentation
├── index.html              # Application interface
├── styles.css              # Application styling
└── package.json            # Dependencies including TF.js

ML Data Storage:
├── closet-data/            # Clothing images and metadata
├── ml-metrics/             # Performance tracking data
└── generated-outfit-*.png  # AI-generated assets
```

---

## 🚀 ML Pipeline Architecture

### 1. Classification Pipeline
```
User Upload → Image Encoding → Gemini Vision API → 
Multi-label Classification → Metadata Storage → Metrics Logging
```

**Capabilities**:
- Automatic categorization (8 classes)
- Weather suitability detection (4 conditions)
- Multi-label formality classification (5+ levels)
- Average latency: 800-2000ms per item

### 2. Outfit Generation Pipeline
```
User Intent → Metadata Filtering → Image Batch Preparation → 
Vision Analysis → Context Injection → Generation → 
Response Validation → Metrics Tracking
```

**Capabilities**:
- 20+ context combinations (5 occasions × 4 weather conditions)
- Two-phase AI processing (analysis + generation)
- Batch optimization (up to 10 images/request)
- Intelligent fallback strategies

### 3. Color Similarity Engine
```
Image → TF Decode → Resize → Histogram Extraction → 
Feature Caching → Similarity Computation → Ranked Results
```

**Capabilities**:
- RGB histogram-based similarity search
- Outfit color harmony scoring (0-100 scale)
- Dominant color extraction
- In-memory feature caching for performance

[See ML_ARCHITECTURE.md for detailed documentation]

---

## 📈 ML Metrics & Monitoring

The app includes comprehensive ML performance tracking:
- **Classification Metrics**: Category distribution, latency, success rates
- **Generation Metrics**: API performance, error tracking, response times
- **Model Versioning**: Track which models are used and their performance
- **Session Analytics**: Historical usage and performance trends

Export metrics for analysis via the UI or programmatically.