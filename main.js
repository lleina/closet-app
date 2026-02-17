const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const config = require('./config');
const MLMetrics = require('./ml-metrics');
const ColorSimilarityEngine = require('./color-similarity');

let mainWindow;
let mlMetrics;
let colorEngine;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      enableRemoteModule: true
    },
    backgroundColor: '#F5F5DC',
    title: 'Closet App'
  });

  mainWindow.loadFile('index.html');

  if (process.argv.includes('--dev')) {
    mainWindow.webContents.openDevTools();
  }

  mainWindow.on('closed', function () {
    mainWindow = null;
  });
}

app.on('ready', createWindow);

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', function () {
  if (mainWindow === null) {
    createWindow();
  }
});

const closetDataPath = path.join(app.getPath('userData'), 'closet-data');
if (!fs.existsSync(closetDataPath)) {
  fs.mkdirSync(closetDataPath, { recursive: true });
}

// Initialize ML Metrics tracking
const metricsPath = path.join(app.getPath('userData'), 'ml-metrics');
mlMetrics = new MLMetrics(metricsPath);
mlMetrics.startSession();

// Initialize Color Similarity Engine
colorEngine = new ColorSimilarityEngine();

ipcMain.handle('upload-clothing', async (event) => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'gif', 'webp'] }
    ]
  });

  if (result.canceled) {
    return { success: false };
  }

  const uploadedFiles = [];
  
  for (const filePath of result.filePaths) {
    const fileName = path.basename(filePath);
    const timestamp = Date.now();
    const newFileName = `${timestamp}_${fileName}`;
    const destPath = path.join(closetDataPath, newFileName);
    
    try {
      fs.copyFileSync(filePath, destPath);
      uploadedFiles.push({
        name: newFileName,
        path: destPath,
        originalName: fileName
      });
    } catch (error) {
      console.error('Error copying file:', error);
    }
  }

  return { success: true, files: uploadedFiles };
});

ipcMain.handle('upload-profile', async (event) => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: [
      { name: 'Images', extensions: ['jpg', 'jpeg', 'png'] }
    ]
  });

  if (result.canceled) {
    return { success: false };
  }

  const filePath = result.filePaths[0];
  const destPath = path.join(closetDataPath, 'profile.jpg');
  
  try {
    fs.copyFileSync(filePath, destPath);
    return { success: true, path: destPath };
  } catch (error) {
    console.error('Error copying profile:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('get-clothing-items', async (event) => {
  try {
    const files = fs.readdirSync(closetDataPath);
    const clothingFiles = files.filter(f => f !== 'profile.jpg' && f !== 'clothing-data.json');
    
    return {
      success: true,
      items: clothingFiles.map(f => ({
        name: f,
        path: path.join(closetDataPath, f)
      }))
    };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('get-profile', async (event) => {
  const profilePath = path.join(closetDataPath, 'profile.jpg');
  if (fs.existsSync(profilePath)) {
    return { success: true, path: profilePath };
  }
  return { success: false };
});

ipcMain.handle('remove-profile', async (event) => {
  const profilePath = path.join(closetDataPath, 'profile.jpg');
  try {
    if (fs.existsSync(profilePath)) {
      fs.unlinkSync(profilePath);
    }
    return { success: true };
  } catch (error) {
    console.error('Error removing profile:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('delete-clothing-item', async (event, itemPath) => {
  try {
    if (fs.existsSync(itemPath)) {
      fs.unlinkSync(itemPath);
    }
    return { success: true };
  } catch (error) {
    console.error('Error deleting clothing item:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('classify-and-save-clothing', async (event, files) => {
  try {
    const genAI = new GoogleGenerativeAI(config.GEMINI_API_KEY);
    const visionModel = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
    
    const newItems = [];
    
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      
      const imageBuffer = fs.readFileSync(file.path);
      const base64Image = imageBuffer.toString('base64');
      const mimeType = file.originalName.match(/\.(jpg|jpeg|png|gif|webp)$/i) 
        ? `image/${file.originalName.match(/\.(jpg|jpeg|png|gif|webp)$/i)[1].toLowerCase().replace('jpg', 'jpeg')}`
        : 'image/jpeg';
      
      const classificationPrompt = `Analyze this clothing item and provide classification in this EXACT format (one line, comma-separated):
CATEGORY, WEATHER, FORMALITY

CATEGORY options: tops, bottoms, dresses, outerwear, shoes, accessories, bags, jewelry
WEATHER options: hot, normal, cold, very-cold, all
FORMALITY options: You can list MULTIPLE separated by / (e.g., "athletic/casual" or "casual/business-casual")
  - casual: everyday wear
  - business-casual: office appropriate
  - formal: dressy events
  - athletic: workout/sports
  - lounge: relaxing at home

IMPORTANT: Be generous with formality - list ALL contexts where this item could work!

Examples:
- White sneakers → shoes, all, athletic/casual
- Black dress pants → bottoms, normal, business-casual/formal
- Tank top → tops, hot, casual/athletic/lounge
- Winter coat → outerwear, very-cold, casual/business-casual/formal
- Running shoes → shoes, all, athletic/casual
- Formal dress → dresses, normal, formal
- Sweatpants → bottoms, cold, athletic/lounge/casual
- Plain t-shirt → tops, normal, casual/athletic/lounge

Analyze the item and respond with ONLY the three values, comma-separated. Be BROAD with formality!`;

      try {
        const startTime = Date.now();
        
        const result = await visionModel.generateContent([
          classificationPrompt,
          {
            inlineData: {
              mimeType: mimeType,
              data: base64Image
            }
          }
        ]);
        
        const response = await result.response;
        const text = response.text().trim();
        const latency = Date.now() - startTime;
        
        console.log(`AI classification for ${file.originalName}: ${text} (${latency}ms)`);
        
        const parts = text.split(',').map(s => s.trim().toLowerCase());
        const category = parts[0] || 'accessories';
        const weather = parts[1] || 'all';
        const formality = parts[2] || 'casual';
        
        const ext = path.extname(file.originalName);
        const filename = `${Date.now()}-${i}${ext}`;
        const destPath = path.join(closetDataPath, filename);
        
        fs.copyFileSync(file.path, destPath);
        
        newItems.push({
          path: destPath,
          originalName: file.originalName,
          category: category,
          weather: weather,
          formality: formality,
          addedAt: new Date().toISOString()
        });
        
        // Log metrics
        mlMetrics.logClassification({
          category,
          weather,
          formality,
          modelVersion: 'gemini-2.5-flash',
          latency,
          success: true
        });
        
        await new Promise(resolve => setTimeout(resolve, 500));
        
      } catch (classifyError) {
        console.error(`Error classifying ${file.originalName}:`, classifyError);
        
        const ext = path.extname(file.originalName);
        const filename = `${Date.now()}-${i}${ext}`;
        const destPath = path.join(closetDataPath, filename);
        
        fs.copyFileSync(file.path, destPath);
        
        newItems.push({
          path: destPath,
          originalName: file.originalName,
          category: 'accessories',
          weather: 'all',
          formality: 'casual',
          addedAt: new Date().toISOString()
        });
      }
    }
    
    const metadataPath = path.join(closetDataPath, 'clothing-data.json');
    let existingData = [];
    
    if (fs.existsSync(metadataPath)) {
      try {
        const fileContent = fs.readFileSync(metadataPath, 'utf-8');
        existingData = JSON.parse(fileContent);
      } catch (err) {
        console.error('Error reading existing data:', err);
      }
    }
    
    const allData = [...existingData, ...newItems];
    fs.writeFileSync(metadataPath, JSON.stringify(allData, null, 2));
    
    return { success: true, items: newItems };
  } catch (error) {
    console.error('Error in classify-and-save-clothing:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('save-clothing-metadata', async (event, metadata) => {
  const metadataPath = path.join(closetDataPath, 'clothing-data.json');
  try {
    fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2));
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('load-clothing-metadata', async (event) => {
  const metadataPath = path.join(closetDataPath, 'clothing-data.json');
  try {
    if (fs.existsSync(metadataPath)) {
      const data = fs.readFileSync(metadataPath, 'utf-8');
      return { success: true, data: JSON.parse(data) };
    }
    return { success: true, data: {} };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

let cachedVisionModel = null;

async function findVisionModel(apiKey) {
  if (cachedVisionModel) {
    return cachedVisionModel;
  }

  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const data = await response.json();
    console.log('Available models:', data.models?.map(m => ({
      name: m.name,
      supportedMethods: m.supportedGenerationMethods
    })));

    const preferredModels = [
      'gemini-2.5-flash',
      'gemini-flash-latest', 
      'gemini-2.0-flash',
      'gemini-2.5-flash-image',
      'gemini-2.5-pro',
      'gemini-pro-latest'
    ];
    
    for (const preferred of preferredModels) {
      for (const modelInfo of data.models || []) {
        const methods = modelInfo.supportedGenerationMethods || [];
        const modelName = modelInfo.name;
        
        if (methods.includes('generateContent') && modelName.includes(preferred)) {
          console.log(`Found suitable vision model: ${modelName}`);
          cachedVisionModel = modelName.replace('models/', '');
          return cachedVisionModel;
        }
      }
    }

    for (const modelInfo of data.models || []) {
      const methods = modelInfo.supportedGenerationMethods || [];
      if (methods.includes('generateContent')) {
        console.log(`Using fallback model: ${modelInfo.name}`);
        cachedVisionModel = modelInfo.name.replace('models/', '');
        return cachedVisionModel;
      }
    }

    return null;
  } catch (error) {
    console.error('Error listing models:', error);
    return null;
  }
}

ipcMain.handle('list-available-models', async (event) => {
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${config.GEMINI_API_KEY}`);
    const data = await response.json();
    return { 
      success: true, 
      models: data.models?.map(m => ({
        name: m.name,
        methods: m.supportedGenerationMethods
      })) || []
    };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

async function filterClothingByMetadata(outfit, occasion, weather, genAI) {
  const itemsWithMetadata = outfit.map((item, index) => ({
    index,
    category: item.category || 'unknown',
    weather: item.weather || 'all',
    formality: item.formality || 'casual',
    path: item.path
  }));
  
  const occasionToFormality = {
    'workout': ['athletic'],
    'lounge': ['lounge', 'casual'],
    'casual': ['casual', 'business-casual'],
    'corporate': ['business-casual', 'formal'],
    'formal': ['formal', 'business-casual']
  };
  
  const weatherCompatibility = {
    'hot': ['hot', 'normal', 'all'],
    'normal': ['hot', 'normal', 'cold', 'all'],
    'cold': ['normal', 'cold', 'very-cold', 'all'],
    'very-cold': ['cold', 'very-cold', 'all']
  };
  
  const filterPrompt = `You are a fashion stylist selecting appropriate clothing items.

TARGET OUTFIT:
- Occasion: ${occasion}
- Weather: ${weather}

AVAILABLE ITEMS:
${itemsWithMetadata.map((item, i) => 
  `${i}. ${item.category} (weather: ${item.weather}, formality: ${item.formality})`
).join('\n')}

RULES:
1. For "${occasion}" occasion, prefer ${occasionToFormality[occasion]?.join(' or ')} formality levels
2. For "${weather}" weather, select items tagged: ${weatherCompatibility[weather]?.join(', ')}
3. Pick items that work together as a complete outfit
4. Be flexible - if an item is close enough, include it

Output format: Just the numbers, comma-separated (e.g., "0,1,3,5")
Select AT LEAST 3-5 items if available.`;

  try {
    const filterModel = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
    const result = await filterModel.generateContent(filterPrompt);
    const responseText = result.response.text().trim();
    
    console.log('AI filter response:', responseText);
    
    const numbers = responseText.match(/\d+/g);
    if (!numbers) {
      console.log('No numbers found in AI response, using fallback filter');
      return fallbackFilter(outfit, occasion, weather);
    }
    
    const selectedIndices = numbers
      .map(s => parseInt(s))
      .filter(n => !isNaN(n) && n >= 0 && n < outfit.length);
    
    if (selectedIndices.length === 0) {
      console.log('AI filtering returned no valid items, using fallback filter');
      return fallbackFilter(outfit, occasion, weather);
    }
    
    const filtered = selectedIndices.map(i => outfit[i]);
    console.log(`AI selected ${filtered.length} items from indices:`, selectedIndices);
    
    return filtered;
  } catch (error) {
    console.error('AI filtering error, using fallback:', error);
    return fallbackFilter(outfit, occasion, weather);
  }
}

function fallbackFilter(outfit, occasion, weather) {
  console.log('Using rule-based filter with', outfit.length, 'items');
  
  const filtered = outfit.filter(item => {
    const itemWeather = (item.weather || 'all').toLowerCase();
    const itemFormality = (item.formality || 'casual').toLowerCase();
    
    const formalityLevels = itemFormality.split('/').map(f => f.trim());
    
    const weatherMatch = itemWeather === 'all' || itemWeather === weather ||
      (weather === 'hot' && ['hot', 'normal'].includes(itemWeather)) ||
      (weather === 'normal' && ['hot', 'normal', 'cold'].includes(itemWeather)) ||
      (weather === 'cold' && ['normal', 'cold', 'very-cold'].includes(itemWeather)) ||
      (weather === 'very-cold' && ['cold', 'very-cold'].includes(itemWeather));
    
    if (!weatherMatch) {
      console.log(`Filtered out ${item.originalName}: weather mismatch (${itemWeather} vs ${weather})`);
      return false;
    }
    
    let formalityMatch = true;
    
    if (occasion === 'workout') {
      if (!formalityLevels.some(f => ['athletic', 'casual'].includes(f))) {
        console.log(`Filtered out ${item.originalName}: not suitable for workout (${itemFormality})`);
        formalityMatch = false;
      }
    } else if (occasion === 'lounge') {
      if (formalityLevels.every(f => ['formal', 'business-casual'].includes(f))) {
        console.log(`Filtered out ${item.originalName}: too formal for lounging (${itemFormality})`);
        formalityMatch = false;
      }
    } else if (occasion === 'formal') {
      if (formalityLevels.every(f => ['athletic', 'lounge'].includes(f))) {
        console.log(`Filtered out ${item.originalName}: too casual for formal (${itemFormality})`);
        formalityMatch = false;
      }
    } else if (occasion === 'corporate') {
      if (formalityLevels.every(f => ['athletic', 'lounge'].includes(f))) {
        console.log(`Filtered out ${item.originalName}: too casual for corporate (${itemFormality})`);
        formalityMatch = false;
      }
    }
    
    if (formalityMatch) {
      console.log(`✓ Keeping ${item.originalName}: ${item.category}, ${itemWeather}, ${itemFormality}`);
    }
    
    return formalityMatch;
  });
  
  console.log(`Rule-based filter kept ${filtered.length} items`);
  return filtered;
}

ipcMain.handle('generate-outfit-description', async (event, { occasion, weather, outfit, profilePicture }) => {
  const startTime = Date.now();
  
  if (!config.IMAGE_GENERATION_ENABLED || !config.GEMINI_API_KEY || config.GEMINI_API_KEY === 'YOUR_API_KEY_HERE') {
    mlMetrics.logOutfitGeneration({
      success: false,
      error: 'API key not configured',
      occasion,
      weather,
      latency: Date.now() - startTime
    });
    return { success: false, error: 'API key not configured' };
  }

  try {
    const genAI = new GoogleGenerativeAI(config.GEMINI_API_KEY);
    
    console.log('Step 0: Filtering clothing based on occasion and weather...');
    const filteredOutfit = fallbackFilter(outfit, occasion, weather);
    
    if (filteredOutfit.length === 0) {
      mlMetrics.logOutfitGeneration({
        success: false,
        error: 'No suitable clothing found',
        occasion,
        weather,
        latency: Date.now() - startTime
      });
      return { 
        success: false, 
        error: 'No suitable clothing found for the selected occasion and weather. Try adding more items to your closet!' 
      };
    }
    
    console.log(`Filtered from ${outfit.length} to ${filteredOutfit.length} items`);
    
    console.log('Step 1: Analyzing your clothing items...');
    const visionModel = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
    
    const limitedOutfit = limitOutfitItems(filteredOutfit);
    
    const imageParts = await prepareImagesForAPI(limitedOutfit);
    
    const analysisPrompt = `Analyze these clothing items in detail. For each item, describe:
- Exact colors (be specific: navy blue, charcoal gray, cream white, etc.)
- Patterns (solid, striped, floral, plaid, etc.)
- Style (fitted, oversized, cropped, etc.)
- Material appearance (cotton, denim, leather, knit, etc.)
- Any distinctive features (buttons, zippers, logos, embroidery, etc.)

Keep it concise but detailed. Format: "Item 1: [description]. Item 2: [description]." etc.`;

    const analysisResult = await visionModel.generateContent([analysisPrompt, ...imageParts]);
    const analysisResponse = await analysisResult.response;
    const clothingAnalysis = analysisResponse.text();
    
    console.log('Clothing analysis:', clothingAnalysis);
    
    console.log('Step 2: Generating outfit image with actual clothing...');
    
    const occasionDescriptions = {
      'corporate': 'professional corporate office setting',
      'formal': 'elegant upscale formal event',
      'casual': 'relaxed casual everyday setting',
      'workout': 'modern fitness gym or studio',
      'lounge': 'cozy comfortable home environment'
    };

    const weatherDescriptions = {
      'hot': 'hot summer weather (80°F+), bright and sunny',
      'normal': 'moderate comfortable weather (60-79°F)',
      'cold': 'cool crisp weather (38-60°F)',
      'very-cold': 'very cold winter weather (below 38°F), possibly snowy'
    };
    
    const weatherOutfitGuidance = {
      'hot': 'light breathable fabrics, exposed skin, summer-appropriate',
      'normal': 'balanced layering, transitional pieces',
      'cold': 'warm layers, outerwear visible, appropriate coverage',
      'very-cold': 'heavy winter outerwear, full coverage, insulated items'
    };
    
    let response;
    
    try {
      const imageModel = genAI.getGenerativeModel({ model: config.GEMINI_MODEL });
      
      // Prepare profile picture if available
      let profileImagePart = null;
      if (profilePicture && fs.existsSync(profilePicture)) {
        const profileBuffer = fs.readFileSync(profilePicture);
        const profileBase64 = profileBuffer.toString('base64');
        profileImagePart = {
          inlineData: {
            data: profileBase64,
            mimeType: 'image/jpeg'
          }
        };
      }
      
      const modelDescription = profileImagePart 
        ? 'the person shown in the reference photo' 
        : 'Jennie Kim from BLACKPINK';
      
      const prompt = `Create a professional fashion photography image of ${modelDescription} wearing these exact clothing items shown in the images. 

Setting: ${occasionDescriptions[occasion]}, perfect for ${weatherDescriptions[weather]}.
Weather-appropriate styling: ${weatherOutfitGuidance[weather]}

Requirements:
- Use the EXACT clothing items from the provided images
- Match all colors, patterns, and styles precisely
- Full body shot showing complete outfit
- Studio lighting with clean white background
- High fashion editorial style${profileImagePart ? '' : '\n- Confident pose, K-pop idol aesthetic'}
- Photorealistic, high quality`;
      
      console.log('Generating outfit image with actual clothing images...');
      
      // Build content array with profile picture first if available
      const contentParts = [prompt];
      if (profileImagePart) {
        contentParts.push(profileImagePart);
      }
      contentParts.push(...imageParts);
      
      const result = await imageModel.generateContent(contentParts);
      response = await result.response;
      
      console.log('Full response:', JSON.stringify(response, null, 2));
    } catch (imageGenError) {
      console.error('Image-to-image generation failed:', imageGenError.message);
      console.log('Falling back to text-based image generation with detailed analysis...');
      
      const imageModel = genAI.getGenerativeModel({ model: config.GEMINI_MODEL });
      const prompt = buildEnhancedImagePrompt(occasion, weather, limitedOutfit, clothingAnalysis, profilePicture);
      const result = await imageModel.generateContent(prompt);
      response = await result.response;
      console.log('Fallback response:', JSON.stringify(response, null, 2));
    }
    
    let imageBase64 = null;
    
    if (response.candidates && response.candidates[0]) {
      const candidate = response.candidates[0];
      console.log('Candidate:', JSON.stringify(candidate, null, 2));
      
      if (candidate.content && candidate.content.parts) {
        for (const part of candidate.content.parts) {
          if (part.inlineData && part.inlineData.data) {
            imageBase64 = part.inlineData.data;
            console.log('Found image in inlineData');
            break;
          }
          if (part.fileData && part.fileData.fileUri) {
            console.log('Found fileData:', part.fileData);
          }
          if (part.text) {
            console.log('Got text response:', part.text.substring(0, 200));
          }
        }
      }
    }
    
    if (!imageBase64 && response.image) {
      imageBase64 = response.image;
      console.log('Found image in direct response.image field');
    }
    
    if (imageBase64) {
      const imagePath = path.join(closetDataPath, `generated-outfit-${Date.now()}.png`);
      const imageBuffer = Buffer.from(imageBase64, 'base64');
      fs.writeFileSync(imagePath, imageBuffer);
      
      console.log('Image generated successfully and saved to:', imagePath);
      
      // Log successful outfit generation
      mlMetrics.logOutfitGeneration({
        success: true,
        occasion,
        weather,
        itemCount: limitedOutfit.length,
        latency: Date.now() - startTime,
        hasImage: true
      });
      
      return { 
        success: true, 
        imageBase64: imageBase64,
        imagePath: imagePath,
        itemCount: limitedOutfit.length,
        analysis: clothingAnalysis
      };
    }
    
    if (response.candidates && response.candidates[0] && response.candidates[0].content && response.candidates[0].content.parts && response.candidates[0].content.parts[0] && response.candidates[0].content.parts[0].text) {
      const text = response.candidates[0].content.parts[0].text;
      console.log('Got text response instead of image');
      
      // Log text-only outfit generation
      mlMetrics.logOutfitGeneration({
        success: true,
        occasion,
        weather,
        itemCount: limitedOutfit.length,
        latency: Date.now() - startTime,
        hasImage: false
      });
      
      return {
        success: true,
        description: text + '\n\nYour clothing analysis:\n' + clothingAnalysis,
        itemCount: limitedOutfit.length,
        isTextOnly: true
      };
    }
    
    console.error('No image found in response. Response structure:', Object.keys(response));
    throw new Error('No image or content generated in response');
  } catch (error) {
    console.error('Error generating outfit image:', error);
    
    // Log failure
    mlMetrics.logOutfitGeneration({
      success: false,
      error: error.message,
      occasion,
      weather,
      latency: Date.now() - startTime
    });
    
    return { success: false, error: error.message };
  }
});

function limitOutfitItems(outfit) {
  const maxItems = config.MAX_IMAGES_PER_REQUEST;
  
  if (outfit.length <= maxItems) {
    return outfit;
  }
  
  const priorityOrder = ['top', 'bottom', 'dress', 'outerwear', 'shoes', 'accessories', 'socks', 'underwear'];
  
  const sortedOutfit = [...outfit].sort((a, b) => {
    const priorityA = priorityOrder.indexOf(a.category.toLowerCase());
    const priorityB = priorityOrder.indexOf(b.category.toLowerCase());
    return priorityA - priorityB;
  });
  
  return sortedOutfit.slice(0, maxItems);
}

async function prepareImagesForAPI(outfit) {
  const imageParts = [];
  
  for (const item of outfit) {
    try {
      const imageBuffer = fs.readFileSync(item.path);
      
      const base64Image = imageBuffer.toString('base64');
      
      const ext = path.extname(item.path).toLowerCase();
      const mimeTypes = {
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.gif': 'image/gif',
        '.webp': 'image/webp'
      };
      const mimeType = mimeTypes[ext] || 'image/jpeg';
      
      imageParts.push({
        inlineData: {
          data: base64Image,
          mimeType: mimeType
        }
      });
    } catch (error) {
      console.error(`Error processing image ${item.path}:`, error);
    }
  }
  
  return imageParts;
}

function buildEnhancedImagePrompt(occasion, weather, outfit, clothingAnalysis, profilePicture) {
  const occasionDescriptions = {
    'corporate': 'professional corporate office setting',
    'formal': 'elegant upscale formal event',
    'casual': 'relaxed casual everyday setting',
    'workout': 'modern fitness gym or studio',
    'lounge': 'cozy comfortable home environment'
  };

  const weatherDescriptions = {
    'hot': 'hot summer weather, light and airy',
    'normal': 'pleasant moderate weather',
    'cold': 'cool autumn/winter weather',
    'very-cold': 'very cold winter weather'
  };
  
  const modelDescription = (profilePicture && fs.existsSync(profilePicture)) 
    ? 'a person' 
    : 'Jennie Kim from BLACKPINK';
  const styleNote = (profilePicture && fs.existsSync(profilePicture))
    ? 'Confident pose with sophisticated styling'
    : 'Confident pose with sophisticated styling\n- K-pop idol aesthetic';

  return `Professional fashion photography of ${modelDescription} wearing this exact outfit:

${clothingAnalysis}

Setting: ${occasionDescriptions[occasion]}, perfect for ${weatherDescriptions[weather]}.

Style requirements:
- Full body shot showing complete outfit
- Studio lighting with clean white background
- High fashion editorial photography style
- ${styleNote}
- Photorealistic, high quality
- Match the EXACT colors, patterns, and styles described above
- Do not add or change any clothing items`;
}

function buildImageGenerationPrompt(occasion, weather, outfit) {
  const occasionDescriptions = {
    'corporate': 'professional corporate office setting',
    'formal': 'elegant upscale formal event',
    'casual': 'relaxed casual everyday setting',
    'workout': 'modern fitness gym or studio',
    'lounge': 'cozy comfortable home environment'
  };

  const weatherDescriptions = {
    'hot': 'hot summer weather, light and airy',
    'normal': 'pleasant moderate weather',
    'cold': 'cool autumn/winter weather',
    'very-cold': 'very cold winter weather'
  };

  const clothingItems = outfit.map(item => {
    const descriptions = {
      'top': 'stylish top',
      'bottom': 'fashionable pants or skirt',
      'dress': 'elegant dress',
      'outerwear': 'trendy jacket or coat',
      'shoes': 'chic footwear',
      'accessories': 'fashionable accessories',
      'socks': 'coordinated socks'
    };
    return descriptions[item.category.toLowerCase()] || item.category;
  }).join(', ');

  return `Professional fashion photography of Jennie Kim from BLACKPINK wearing ${clothingItems}. 
${occasionDescriptions[occasion]}, perfect for ${weatherDescriptions[weather]}.
Full body shot, studio lighting, clean white background, high fashion editorial style.
Confident pose, sophisticated styling, K-pop idol aesthetic, photorealistic, high quality.`;
}

// ML Metrics IPC Handlers
ipcMain.handle('get-ml-metrics', async (event) => {
  try {
    const summary = mlMetrics.getSummary();
    return { success: true, metrics: summary };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle('export-ml-metrics', async (event) => {
  try {
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Export ML Metrics',
      defaultPath: `ml-metrics-${Date.now()}.json`,
      filters: [{ name: 'JSON', extensions: ['json'] }]
    });

    if (result.canceled || !result.filePath) {
      return { success: false, canceled: true };
    }

    const exported = mlMetrics.exportMetrics(result.filePath);
    return { success: exported, path: result.filePath };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// Color Similarity IPC Handlers
ipcMain.handle('find-similar-items', async (event, { targetPath, allItems }) => {
  try {
    const candidatePaths = allItems.map(item => item.path);
    const similar = await colorEngine.findSimilarItems(targetPath, candidatePaths, 5);
    
    return { success: true, similarItems: similar };
  } catch (error) {
    console.error('Error finding similar items:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('calculate-outfit-harmony', async (event, outfitPaths) => {
  try {
    const harmony = await colorEngine.calculateOutfitHarmony(outfitPaths);
    return { success: true, harmony };
  } catch (error) {
    console.error('Error calculating outfit harmony:', error);
    return { success: false, error: error.message };
  }
});

ipcMain.handle('extract-dominant-colors', async (event, imagePath) => {
  try {
    const colors = await colorEngine.extractDominantColors(imagePath, 5);
    return { success: true, colors };
  } catch (error) {
    console.error('Error extracting dominant colors:', error);
    return { success: false, error: error.message };
  }
});

// End session on app quit
app.on('before-quit', () => {
  if (mlMetrics) {
    mlMetrics.endSession();
  }
});
