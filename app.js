const { ipcRenderer } = require('electron');

let state = {
    clothingItems: [],
    selectedOccasion: null,
    selectedWeather: null,
    profilePicture: null,
    currentOutfit: null,
    uploadedFiles: []
};

const addButton = document.getElementById('addButton');
const profileButton = document.getElementById('profileButton');
const dressMeButton = document.getElementById('dressMeButton');
const uploadModal = document.getElementById('uploadModal');
const closeModal = document.getElementById('closeModal');
const uploadButton = document.getElementById('uploadButton');
const saveButton = document.getElementById('saveButton');
const closetContent = document.getElementById('closetContent');
const mirrorContent = document.getElementById('mirrorContent');
const uploadedItems = document.getElementById('uploadedItems');
const categorizationSection = document.getElementById('categorizationSection');

const CATEGORIES = [
    'Top',
    'Bottom',
    'Dress',
    'Outerwear',
    'Shoes',
    'Accessories',
    'Socks',
    'Underwear'
];

async function init() {
    await loadClothingItems();
    await loadProfile();
    setupEventListeners();
}

function setupEventListeners() {
    addButton.addEventListener('click', () => {
        uploadModal.classList.add('show');
        state.uploadedFiles = [];
        uploadedItems.innerHTML = '';
        categorizationSection.innerHTML = '';
    });

    closeModal.addEventListener('click', () => {
        uploadModal.classList.remove('show');
    });

    uploadModal.addEventListener('click', (e) => {
        if (e.target === uploadModal) {
            uploadModal.classList.remove('show');
        }
    });

    uploadButton.addEventListener('click', handleUpload);

    saveButton.addEventListener('click', handleSaveClothing);

    profileButton.addEventListener('click', handleProfileUpload);

    dressMeButton.addEventListener('click', generateOutfit);

    document.getElementById('occasionFilters').addEventListener('click', (e) => {
        if (e.target.classList.contains('filter-btn')) {
            document.querySelectorAll('#occasionFilters .filter-btn').forEach(btn => {
                btn.classList.remove('active');
            });
            e.target.classList.add('active');
            state.selectedOccasion = e.target.dataset.occasion;
            updateDressMeButton();
        }
    });

    document.getElementById('weatherFilters').addEventListener('click', (e) => {
        if (e.target.classList.contains('filter-btn')) {
            document.querySelectorAll('#weatherFilters .filter-btn').forEach(btn => {
                btn.classList.remove('active');
            });
            e.target.classList.add('active');
            state.selectedWeather = e.target.dataset.weather;
            updateDressMeButton();
        }
    });
}

function updateDressMeButton() {
    if (state.selectedOccasion && state.selectedWeather && state.clothingItems.length > 0) {
        dressMeButton.disabled = false;
    } else {
        dressMeButton.disabled = true;
    }
}

async function handleUpload() {
    const result = await ipcRenderer.invoke('upload-clothing');
    
    if (result.success && result.files.length > 0) {
        state.uploadedFiles = result.files;
        displayUploadedFiles();
        createCategorizationForm();
    }
}

function displayUploadedFiles() {
    uploadedItems.innerHTML = '';
    
    state.uploadedFiles.forEach((file, index) => {
        const itemDiv = document.createElement('div');
        itemDiv.className = 'uploaded-item';
        
        const img = document.createElement('img');
        img.src = file.path;
        img.alt = file.originalName;
        
        itemDiv.appendChild(img);
        uploadedItems.appendChild(itemDiv);
    });
}

function createCategorizationForm() {
    categorizationSection.innerHTML = '<h3 style="color: #5D4E37; margin-bottom: 15px;">Ready to Analyze</h3><p style="color: #5D4E37; text-align: center;">Click "Save & Close" and AI will automatically classify your items by category, weather suitability, and formality level.</p>';
}

async function handleSaveClothing() {
    categorizationSection.innerHTML = '<p style="text-align: center; padding: 20px; color: #5D4E37;">🤖 AI is analyzing your clothing items...</p>';
    saveButton.disabled = true;
    saveButton.textContent = 'Analyzing...';
    
    try {
        const result = await ipcRenderer.invoke('classify-and-save-clothing', state.uploadedFiles);
        
        if (!result.success) {
            alert('Failed to save clothing items: ' + result.error);
            return;
        }
        
        result.items.forEach(item => {
            state.clothingItems.push(item);
        });
        
        displayClothingItems();
        uploadModal.classList.remove('show');
        updateDressMeButton();
        
        saveButton.disabled = false;
        saveButton.textContent = 'Save & Close';
    } catch (error) {
        console.error('Error saving clothing:', error);
        alert('Failed to save clothing items. Please try again.');
        saveButton.disabled = false;
        saveButton.textContent = 'Save & Close';
    }
}

async function loadClothingItems() {
    const result = await ipcRenderer.invoke('load-clothing-metadata');
    
    if (result.success && result.data) {
        state.clothingItems = Array.isArray(result.data) ? result.data : [];
        displayClothingItems();
    }
}

function displayClothingItems() {
    if (state.clothingItems.length === 0) {
        closetContent.innerHTML = '<p class="empty-message">Click + to add clothing items</p>';
        return;
    }
    
    closetContent.innerHTML = '';
    
    state.clothingItems.forEach((item, index) => {
        const itemDiv = document.createElement('div');
        itemDiv.className = 'clothing-item';
        itemDiv.dataset.index = index;
        
        const img = document.createElement('img');
        img.src = item.path;
        img.alt = item.originalName;
        
        const categoryLabel = document.createElement('div');
        categoryLabel.className = 'clothing-category';
        categoryLabel.textContent = item.category.charAt(0).toUpperCase() + item.category.slice(1);
        
        itemDiv.appendChild(img);
        itemDiv.appendChild(categoryLabel);
        closetContent.appendChild(itemDiv);
        
        itemDiv.draggable = true;
        itemDiv.addEventListener('dragstart', handleDragStart);
    });
    
    updateDressMeButton();
}

async function handleProfileUpload() {
    const result = await ipcRenderer.invoke('upload-profile');
    
    if (result.success) {
        state.profilePicture = result.path;
        displayProfile();
    }
}

async function loadProfile() {
    const result = await ipcRenderer.invoke('get-profile');
    
    if (result.success) {
        state.profilePicture = result.path;
        displayProfile();
    }
}

function displayProfile() {
    console.log('Profile loaded:', state.profilePicture);
}

async function generateOutfit() {
    if (!state.selectedOccasion || !state.selectedWeather) {
        return;
    }
    
    showLoadingMessage();
    
    const suitableItems = filterClothingByPreferences();
    
    const outfit = createOutfitCombination(suitableItems);
    
    if (outfit) {
        state.currentOutfit = outfit;
        
        const descriptionResult = await ipcRenderer.invoke('generate-outfit-description', {
            occasion: state.selectedOccasion,
            weather: state.selectedWeather,
            outfit: outfit
        });
        
        if (descriptionResult.success && descriptionResult.imageBase64) {
            displayGeneratedOutfitImage(descriptionResult.imageBase64, outfit);
        } else if (descriptionResult.success && descriptionResult.isTextOnly) {
            const limitWarning = descriptionResult.itemCount < outfit.length 
                ? `Note: AI analyzed ${descriptionResult.itemCount} of ${outfit.length} items.` 
                : null;
            displayOutfitWithJennie(outfit, descriptionResult.description, limitWarning);
        } else {
            console.error('Image generation failed:', descriptionResult.error);
            displayOutfit(outfit, null);
        }
    } else {
        showNoOutfitMessage();
    }
}

function filterClothingByPreferences() {
    const weatherMap = {
        'hot': ['top', 'bottom', 'shoes', 'accessories'],
        'normal': ['top', 'bottom', 'shoes', 'accessories', 'outerwear'],
        'cold': ['top', 'bottom', 'outerwear', 'shoes', 'accessories', 'socks'],
        'very-cold': ['top', 'bottom', 'outerwear', 'shoes', 'accessories', 'socks']
    };
    
    const occasionMap = {
        'corporate': ['top', 'bottom', 'shoes', 'outerwear'],
        'formal': ['dress', 'top', 'bottom', 'shoes', 'accessories'],
        'casual': ['top', 'bottom', 'shoes', 'accessories'],
        'workout': ['top', 'bottom', 'shoes'],
        'lounge': ['top', 'bottom', 'socks']
    };
    
    const neededCategories = weatherMap[state.selectedWeather] || [];
    
    return state.clothingItems.filter(item => 
        neededCategories.includes(item.category)
    );
}

function createOutfitCombination(items) {
    if (items.length === 0) return null;
    
    const outfit = [];
    const categories = {};
    
    items.forEach(item => {
        if (!categories[item.category]) {
            categories[item.category] = [];
        }
        categories[item.category].push(item);
    });
    
    Object.keys(categories).forEach(category => {
        const categoryItems = categories[category];
        const randomItem = categoryItems[Math.floor(Math.random() * categoryItems.length)];
        outfit.push(randomItem);
    });
    
    return outfit;
}

function displayOutfit(outfit, aiDescription = null, limitWarning = null) {
    const modelDisplay = document.getElementById('modelDisplay');
    modelDisplay.innerHTML = '';
    
    const container = document.createElement('div');
    container.style.cssText = `
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: 20px;
        width: 100%;
        height: 100%;
        overflow-y: auto;
    `;
    
    if (aiDescription) {
        const descriptionDiv = document.createElement('div');
        descriptionDiv.style.cssText = `
            background: rgba(232, 213, 196, 0.3);
            padding: 15px;
            border-radius: 10px;
            margin-bottom: 15px;
            color: #5D4E37;
            font-size: 12px;
            line-height: 1.5;
            text-align: center;
            border: 1px solid #E8D5C4;
        `;
        descriptionDiv.innerHTML = `
            <div style="font-weight: 600; margin-bottom: 8px; font-size: 13px;">✨ Your Outfit</div>
            <div>${aiDescription}</div>
            ${limitWarning ? `<div style="margin-top: 10px; font-size: 10px; color: #8B7355; font-style: italic;">${limitWarning}</div>` : ''}
        `;
        container.appendChild(descriptionDiv);
    }
    
    const outfitContainer = document.createElement('div');
    outfitContainer.style.cssText = `
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: 10px;
        max-width: 300px;
    `;
    
    outfit.forEach(item => {
        const itemDiv = document.createElement('div');
        itemDiv.style.cssText = `
            position: relative;
            aspect-ratio: 1;
            border-radius: 10px;
            overflow: hidden;
            border: 2px solid #E8D5C4;
        `;
        
        const img = document.createElement('img');
        img.src = item.path;
        img.style.cssText = `
            width: 100%;
            height: 100%;
            object-fit: cover;
        `;
        
        const label = document.createElement('div');
        label.textContent = item.category.charAt(0).toUpperCase() + item.category.slice(1);
        label.style.cssText = `
            position: absolute;
            bottom: 0;
            left: 0;
            right: 0;
            background: rgba(232, 213, 196, 0.9);
            color: #5D4E37;
            font-size: 10px;
            padding: 4px;
            text-align: center;
            font-weight: 600;
        `;
        
        itemDiv.appendChild(img);
        itemDiv.appendChild(label);
        outfitContainer.appendChild(itemDiv);
    });
    
    container.appendChild(outfitContainer);
    modelDisplay.appendChild(container);
}

function showNoOutfitMessage() {
    const modelDisplay = document.getElementById('modelDisplay');
    modelDisplay.innerHTML = '<p class="mirror-text">Not enough items to create an outfit. Try adding more clothing!</p>';
}

function showLoadingMessage() {
    const modelDisplay = document.getElementById('modelDisplay');
    modelDisplay.innerHTML = '<p class="mirror-text">✨ Generating your outfit image with Jennie Kim...<br><small style="font-size: 10px; margin-top: 10px; display: block;">This may take 10-20 seconds</small></p>';
}

function displayGeneratedOutfitImage(imageBase64, outfit) {
    const modelDisplay = document.getElementById('modelDisplay');
    modelDisplay.innerHTML = '';
    
    const container = document.createElement('div');
    container.style.cssText = `
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: 10px;
        width: 100%;
        height: 100%;
        overflow-y: auto;
    `;
    
    const generatedImage = document.createElement('img');
    generatedImage.src = `data:image/png;base64,${imageBase64}`;
    generatedImage.style.cssText = `
        max-width: 100%;
        max-height: 80%;
        object-fit: contain;
        border-radius: 15px;
        border: 3px solid #E8D5C4;
        margin-bottom: 10px;
    `;
    
    const infoDiv = document.createElement('div');
    infoDiv.style.cssText = `
        background: rgba(232, 213, 196, 0.3);
        padding: 10px 15px;
        border-radius: 10px;
        color: #5D4E37;
        font-size: 11px;
        text-align: center;
        border: 1px solid #E8D5C4;
        margin-top: 5px;
    `;
    infoDiv.innerHTML = `
        <div style="font-weight: 600; margin-bottom: 4px;">✨ AI Generated Outfit</div>
        <div>Jennie Kim wearing ${outfit.length} items from your closet</div>
    `;
    
    container.appendChild(generatedImage);
    container.appendChild(infoDiv);
    modelDisplay.appendChild(container);
}

function displayOutfitWithJennie(outfit, aiDescription, limitWarning = null) {
    const modelDisplay = document.getElementById('modelDisplay');
    modelDisplay.innerHTML = '';
    
    const container = document.createElement('div');
    container.style.cssText = `
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: 15px;
        width: 100%;
        height: 100%;
        overflow-y: auto;
    `;
    
    const jennieSection = document.createElement('div');
    jennieSection.style.cssText = `
        width: 100%;
        max-width: 250px;
        aspect-ratio: 9/16;
        background: linear-gradient(135deg, #FFE5E5 0%, #FFF0F5 100%);
        border-radius: 15px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        margin-bottom: 15px;
        border: 3px solid #E8D5C4;
        position: relative;
        overflow: hidden;
    `;
    
    jennieSection.innerHTML = `
        <div style="font-size: 48px; margin-bottom: 10px;">👗</div>
        <div style="color: #8B7355; font-size: 13px; font-weight: 600; text-align: center; padding: 0 20px;">
            Jennie Kim Style
        </div>
        <div style="color: #B8A593; font-size: 11px; margin-top: 5px;">
            Visualize the outfit
        </div>
    `;
    
    const descriptionDiv = document.createElement('div');
    descriptionDiv.style.cssText = `
        background: rgba(232, 213, 196, 0.3);
        padding: 15px;
        border-radius: 10px;
        margin-bottom: 10px;
        color: #5D4E37;
        font-size: 12px;
        line-height: 1.6;
        border: 1px solid #E8D5C4;
        width: 100%;
    `;
    descriptionDiv.innerHTML = `
        <div style="font-weight: 600; margin-bottom: 10px; font-size: 13px; text-align: center;">
            ✨ Jennie Kim Fashion Vision
        </div>
        <div style="white-space: pre-wrap;">${aiDescription}</div>
        ${limitWarning ? `<div style="margin-top: 10px; font-size: 10px; color: #8B7355; font-style: italic; text-align: center;">${limitWarning}</div>` : ''}
    `;
    
    const outfitGrid = document.createElement('div');
    outfitGrid.style.cssText = `
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 8px;
        width: 100%;
        margin-top: 10px;
    `;
    
    outfit.forEach(item => {
        const itemDiv = document.createElement('div');
        itemDiv.style.cssText = `
            position: relative;
            aspect-ratio: 1;
            border-radius: 8px;
            overflow: hidden;
            border: 2px solid #E8D5C4;
        `;
        
        const img = document.createElement('img');
        img.src = item.path;
        img.style.cssText = `
            width: 100%;
            height: 100%;
            object-fit: cover;
        `;
        
        itemDiv.appendChild(img);
        outfitGrid.appendChild(itemDiv);
    });
    
    container.appendChild(jennieSection);
    container.appendChild(descriptionDiv);
    container.appendChild(outfitGrid);
    modelDisplay.appendChild(container);
}

function handleDragStart(e) {
    const itemIndex = e.target.dataset.index;
    e.dataTransfer.effectAllowed = 'copy';
    e.dataTransfer.setData('text/plain', itemIndex);
}

mirrorContent.addEventListener('dragover', (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
});

mirrorContent.addEventListener('drop', (e) => {
    e.preventDefault();
    const itemIndex = e.dataTransfer.getData('text/plain');
    const item = state.clothingItems[itemIndex];
    
    if (item && state.currentOutfit) {
        const categoryIndex = state.currentOutfit.findIndex(outfitItem => 
            outfitItem.category === item.category
        );
        
        if (categoryIndex !== -1) {
            state.currentOutfit[categoryIndex] = item;
        } else {
            state.currentOutfit.push(item);
        }
        
        displayOutfit(state.currentOutfit);
    }
});

init();

async function checkAvailableModels() {
    const result = await ipcRenderer.invoke('list-available-models');
    if (result.success) {
        console.log('Available Gemini models:', result.models);
    } else {
        console.log('Could not list models:', result.error);
    }
}
