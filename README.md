# Closet App

A desktop application to manage your closet and generate outfit recommendations.

## Features

- **Closet Management**: Upload and organize your clothing items with automatic categorization
- **Outfit Generation**: Get outfit suggestions based on occasion and weather
- **Personal Mirror**: Upload your photo to see how outfits look on you (or use the default model)
- **Drag & Drop**: Easily customize generated outfits by dragging items to the mirror
- **Persistent Storage**: All your clothing items are saved locally on your PC

## Installation

1. Install dependencies:
```bash
npm install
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

- Electron - Desktop application framework
- HTML/CSS/JavaScript - Frontend
- Node.js - Backend processing

## Project Structure

```
closet-app/
├── main.js          # Electron main process
├── index.html       # Main application window
├── styles.css       # Application styling
├── app.js           # Application logic
├── package.json     # Dependencies and scripts
└── README.md        # This file
```

## Data Storage

All clothing images and metadata are stored in your system's application data folder:
- Windows: `%APPDATA%/closet-app/closet-data/`
- macOS: `~/Library/Application Support/closet-app/closet-data/`
- Linux: `~/.config/closet-app/closet-data/`