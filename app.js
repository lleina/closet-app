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
const metricsModal = document.getElementById('metricsModal');
const closeMetrics = document.getElementById('closeMetrics');
const metricsButton = document.getElementById('metricsButton');
const exportMetrics = document.getElementById('exportMetrics');
const metricsContent = document.getElementById('metricsContent');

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

    metricsButton.addEventListener('click', showMetrics);

    closeMetrics.addEventListener('click', () => {
        metricsModal.classList.remove('show');
    });

    metricsModal.addEventListener('click', (e) => {
        if (e.target === metricsModal) {
            metricsModal.classList.remove('show');
        }
    });

    exportMetrics.addEventListener('click', handleExportMetrics);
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
        
        // Create tooltip with classification details
        const tooltip = document.createElement('div');
        tooltip.className = 'item-tooltip';
        tooltip.innerHTML = `
            <div class="tooltip-header">🤖 AI Classification</div>
            <div class="tooltip-row"><strong>Category:</strong> ${item.category || 'unknown'}</div>
            <div class="tooltip-row"><strong>Weather:</strong> ${item.weather || 'unknown'}</div>
            <div class="tooltip-row"><strong>Formality:</strong> ${item.formality || 'unknown'}</div>
            <div class="tooltip-footer">${item.originalName}</div>
        `;
        
        // Create edit button
        const editButton = document.createElement('button');
        editButton.className = 'item-edit-btn';
        editButton.innerHTML = '✏️';
        editButton.title = 'Edit classification';
        editButton.onclick = (e) => {
            e.stopPropagation();
            e.preventDefault();
            openEditModal(index);
        };
        
        // Create delete button
        const deleteButton = document.createElement('button');
        deleteButton.className = 'item-delete-btn';
        deleteButton.innerHTML = '🗑️';
        deleteButton.title = 'Delete item';
        deleteButton.onclick = (e) => {
            e.stopPropagation();
            e.preventDefault();
            handleDeleteClothing(index);
        };
        
        const img = document.createElement('img');
        img.src = item.path;
        img.alt = item.originalName;
        
        const categoryLabel = document.createElement('div');
        categoryLabel.className = 'clothing-category';
        categoryLabel.textContent = item.category.charAt(0).toUpperCase() + item.category.slice(1);
        
        itemDiv.appendChild(img);
        itemDiv.appendChild(categoryLabel);
        itemDiv.appendChild(tooltip);
        itemDiv.appendChild(editButton);
        itemDiv.appendChild(deleteButton);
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

async function handleProfileRemove() {
    const confirmed = confirm('Remove your profile picture? Outfits will use Jennie Kim as the default model.');
    if (!confirmed) return;
    
    const result = await ipcRenderer.invoke('remove-profile');
    
    if (result.success) {
        state.profilePicture = null;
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
    
    const profileButton = document.getElementById('profileButton');
    const modelDisplay = document.getElementById('modelDisplay');
    
    if (state.profilePicture) {
        // Add visual indicator that profile is set
        profileButton.style.background = 'linear-gradient(135deg, #FFE5E5 0%, #FFF0F5 100%)';
        profileButton.style.border = '2px solid #E8D5C4';
        profileButton.title = 'Profile picture uploaded! Click to change';
        
        // Show profile preview in mirror if no outfit is displayed
        if (!state.currentOutfit) {
            showProfilePreview();
        }
    } else {
        // Reset to default style
        profileButton.style.background = '';
        profileButton.style.border = '';
        profileButton.title = 'Upload your photo for personalized outfits';
        
        // Show upload prompt in mirror if no outfit is displayed
        if (!state.currentOutfit) {
            showProfileUploadPrompt();
        }
    }
}

function showProfileUploadPrompt() {
    const modelDisplay = document.getElementById('modelDisplay');
    modelDisplay.innerHTML = `
        <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100%; padding: 20px;">
            <div style="font-size: 64px; margin-bottom: 15px;">👤</div>
            <button id="uploadProfileBtn" style="
                background: linear-gradient(135deg, #FFE5E5 0%, #FFF0F5 100%);
                border: 2px solid #E8D5C4;
                color: #5D4E37;
                padding: 15px 30px;
                border-radius: 25px;
                font-size: 14px;
                font-weight: 600;
                cursor: pointer;
                transition: all 0.3s ease;
                box-shadow: 0 4px 15px rgba(0, 0, 0, 0.1);
            " onmouseover="this.style.transform='scale(1.05)'; this.style.boxShadow='0 6px 20px rgba(0, 0, 0, 0.15)';" onmouseout="this.style.transform='scale(1)'; this.style.boxShadow='0 4px 15px rgba(0, 0, 0, 0.1)';">
                📸 Add Image of Me
            </button>
            <p style="color: #8B7355; font-size: 12px; margin-top: 15px; text-align: center; max-width: 250px; line-height: 1.5;">
                Upload your photo to see yourself wearing your outfits! Otherwise, we'll use Jennie Kim as the default model.
            </p>
        </div>
    `;
    
    document.getElementById('uploadProfileBtn').addEventListener('click', handleProfileUpload);
}

function showProfilePreview() {
    const modelDisplay = document.getElementById('modelDisplay');
    modelDisplay.innerHTML = `
        <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100%; padding: 20px;">
            <div style="
                max-width: 250px;
                max-height: 380px;
                overflow: hidden;
                border: 4px solid #E8D5C4;
                border-radius: 15px;
                box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2);
                margin-bottom: 15px;
            ">
                <img src="file://${state.profilePicture}" style="width: 100%; height: 100%; object-fit: contain; background: white;" />
            </div>
            <p style="color: #5D4E37; font-size: 14px; font-weight: 600; margin-bottom: 10px;">✓ Profile Picture Set</p>
            <div style="display: flex; gap: 10px; margin-bottom: 10px;">
                <button id="changeProfileBtn" style="
                    background: linear-gradient(135deg, #FFE5E5 0%, #FFF0F5 100%);
                    border: 2px solid #E8D5C4;
                    color: #5D4E37;
                    padding: 8px 16px;
                    border-radius: 20px;
                    font-size: 12px;
                    font-weight: 600;
                    cursor: pointer;
                    transition: all 0.2s ease;
                " onmouseover="this.style.transform='scale(1.05)';" onmouseout="this.style.transform='scale(1)';">
                    🔄 Change Photo
                </button>
                <button id="removeProfileBtn" style="
                    background: white;
                    border: 2px solid #E8D5C4;
                    color: #8B7355;
                    padding: 8px 16px;
                    border-radius: 20px;
                    font-size: 12px;
                    font-weight: 600;
                    cursor: pointer;
                    transition: all 0.2s ease;
                " onmouseover="this.style.background='#FFF5F5'; this.style.transform='scale(1.05)';" onmouseout="this.style.background='white'; this.style.transform='scale(1)';">
                    🗑️ Remove
                </button>
            </div>
            <p style="color: #8B7355; font-size: 11px; text-align: center; max-width: 250px; line-height: 1.5;">
                Your outfits will be personalized with your image!
            </p>
        </div>
    `;
    
    document.getElementById('changeProfileBtn').addEventListener('click', handleProfileUpload);
    document.getElementById('removeProfileBtn').addEventListener('click', handleProfileRemove);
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
            outfit: outfit,
            profilePicture: state.profilePicture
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
    const modelName = state.profilePicture ? 'you' : 'Jennie Kim';
    modelDisplay.innerHTML = `<p class="mirror-text">✨ Generating your outfit image${state.profilePicture ? '' : ' with Jennie Kim'}...<br><small style="font-size: 10px; margin-top: 10px; display: block;">This may take 10-20 seconds</small></p>`;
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
        <div>${state.profilePicture ? 'You wearing' : 'Jennie Kim wearing'} ${outfit.length} items from your closet</div>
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
            ${state.profilePicture ? 'Your Style' : 'Jennie Kim Style'}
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
            ✨ ${state.profilePicture ? 'Your' : 'Jennie Kim'} Fashion Vision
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

async function showMetrics() {
    metricsModal.classList.add('show');
    metricsContent.innerHTML = '<p style="text-align: center; padding: 40px; color: #8B7355;">Loading metrics...</p>';
    
    const result = await ipcRenderer.invoke('get-ml-metrics');
    
    if (result.success && result.metrics) {
        displayMetrics(result.metrics);
    } else {
        metricsContent.innerHTML = '<p style="text-align: center; padding: 40px; color: #D2691E;">Error loading metrics</p>';
    }
}

function displayMetrics(metrics) {
    metricsContent.innerHTML = `
        <div class="metrics-grid">
            <div class="metric-card">
                <div class="metric-icon">🏷️</div>
                <div class="metric-value">${metrics.totalClassifications}</div>
                <div class="metric-label">Items Classified</div>
            </div>
            
            <div class="metric-card">
                <div class="metric-icon">👗</div>
                <div class="metric-value">${metrics.totalOutfitGenerations}</div>
                <div class="metric-label">Outfits Generated</div>
            </div>
            
            <div class="metric-card">
                <div class="metric-icon">✅</div>
                <div class="metric-value">${metrics.successRate}</div>
                <div class="metric-label">Success Rate</div>
            </div>
            
            <div class="metric-card">
                <div class="metric-icon">⚡</div>
                <div class="metric-value">${metrics.avgClassificationTime}</div>
                <div class="metric-label">Avg Classification Time</div>
            </div>
            
            <div class="metric-card">
                <div class="metric-icon">🎨</div>
                <div class="metric-value">${metrics.avgOutfitGenerationTime}</div>
                <div class="metric-label">Avg Generation Time</div>
            </div>
            
            <div class="metric-card">
                <div class="metric-icon">🤖</div>
                <div class="metric-value">${metrics.modelVersions.length || 0}</div>
                <div class="metric-label">Models Used</div>
            </div>
        </div>
        
        ${metrics.topCategories && metrics.topCategories.length > 0 ? `
        <div class="metrics-section">
            <h3>Top Categories</h3>
            <div class="stats-list">
                ${metrics.topCategories.map(cat => `
                    <div class="stat-item">
                        <span class="stat-name">${cat.name}</span>
                        <span class="stat-value">${cat.count}</span>
                    </div>
                `).join('')}
            </div>
        </div>
        ` : ''}
        
        ${metrics.topWeather && metrics.topWeather.length > 0 ? `
        <div class="metrics-section">
            <h3>Weather Preferences</h3>
            <div class="stats-list">
                ${metrics.topWeather.map(w => `
                    <div class="stat-item">
                        <span class="stat-name">${w.name}</span>
                        <span class="stat-value">${w.count}</span>
                    </div>
                `).join('')}
            </div>
        </div>
        ` : ''}
        
        ${metrics.topFormality && metrics.topFormality.length > 0 ? `
        <div class="metrics-section">
            <h3>Formality Distribution</h3>
            <div class="stats-list">
                ${metrics.topFormality.map(f => `
                    <div class="stat-item">
                        <span class="stat-name">${f.name}</span>
                        <span class="stat-value">${f.count}</span>
                    </div>
                `).join('')}
            </div>
        </div>
        ` : ''}
        
        ${metrics.recentErrors && metrics.recentErrors.length > 0 ? `
        <div class="metrics-section">
            <h3>Recent Errors</h3>
            <div class="error-list">
                ${metrics.recentErrors.map(err => `
                    <div class="error-item">
                        <div class="error-type">${err.type || 'Unknown'}</div>
                        <div class="error-message">${err.error}</div>
                        <div class="error-time">${new Date(err.timestamp).toLocaleString()}</div>
                    </div>
                `).join('')}
            </div>
        </div>
        ` : ''}
        
        ${metrics.modelVersions && metrics.modelVersions.length > 0 ? `
        <div class="metrics-section">
            <h3>Model Versions</h3>
            <div class="model-list">
                ${metrics.modelVersions.map(model => `
                    <div class="model-tag">${model}</div>
                `).join('')}
            </div>
        </div>
        ` : ''}
    `;
}

async function handleExportMetrics() {
    const result = await ipcRenderer.invoke('export-ml-metrics');
    
    if (result.success) {
        alert(`Metrics exported successfully to:\n${result.path}`);
    } else if (!result.canceled) {
        alert('Failed to export metrics: ' + (result.error || 'Unknown error'));
    }
}

// Edit Classification Modal
const editModal = document.getElementById('editModal');
const closeEdit = document.getElementById('closeEdit');
const cancelEdit = document.getElementById('cancelEdit');
const saveEdit = document.getElementById('saveEdit');
const editItemImage = document.getElementById('editItemImage');
const editItemName = document.getElementById('editItemName');
const editCategory = document.getElementById('editCategory');
const editWeather = document.getElementById('editWeather');
const editFormality = document.getElementById('editFormality');

let currentEditIndex = null;

function openEditModal(index) {
    const item = state.clothingItems[index];
    currentEditIndex = index;
    
    // Populate modal with current values
    editItemImage.src = item.path;
    editItemName.textContent = item.originalName;
    editCategory.value = item.category || 'accessories';
    editWeather.value = item.weather || 'all';
    editFormality.value = item.formality || 'casual';
    
    editModal.classList.add('show');
}

closeEdit.addEventListener('click', () => {
    editModal.classList.remove('show');
    currentEditIndex = null;
});

cancelEdit.addEventListener('click', () => {
    editModal.classList.remove('show');
    currentEditIndex = null;
});

editModal.addEventListener('click', (e) => {
    if (e.target === editModal) {
        editModal.classList.remove('show');
        currentEditIndex = null;
    }
});

saveEdit.addEventListener('click', async () => {
    if (currentEditIndex === null) return;
    
    // Update the item with new classifications
    state.clothingItems[currentEditIndex].category = editCategory.value;
    state.clothingItems[currentEditIndex].weather = editWeather.value;
    state.clothingItems[currentEditIndex].formality = editFormality.value;
    
    // Save to metadata file
    const result = await ipcRenderer.invoke('save-clothing-metadata', state.clothingItems);
    
    if (result.success) {
        // Refresh the display
        displayClothingItems();
        editModal.classList.remove('show');
        currentEditIndex = null;
    } else {
        alert('Failed to save changes: ' + (result.error || 'Unknown error'));
    }
});

// Helper function for formality tags
window.addFormality = function(formalityType) {
    const current = editFormality.value.trim();
    const parts = current.split('/').map(p => p.trim()).filter(p => p);
    
    if (!parts.includes(formalityType)) {
        parts.push(formalityType);
    }
    
    editFormality.value = parts.join('/');
};

// Delete clothing item
async function handleDeleteClothing(index) {
    const item = state.clothingItems[index];
    const confirmed = confirm(`Delete "${item.originalName}" from your closet?`);
    
    if (!confirmed) return;
    
    const result = await ipcRenderer.invoke('delete-clothing-item', item.path);
    
    if (result.success) {
        // Remove from state
        state.clothingItems.splice(index, 1);
        
        // Save updated metadata
        await ipcRenderer.invoke('save-clothing-metadata', state.clothingItems);
        
        // Refresh display
        displayClothingItems();
    } else {
        alert('Failed to delete item: ' + (result.error || 'Unknown error'));
    }
}
