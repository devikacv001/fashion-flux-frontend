/**
 * ============================================
 * Fashion Flux - Main JavaScript
 * Handles image upload, preview, and recommendations
 * ============================================
 */

// ==================== DOM ELEMENTS ====================
const dropzone = document.getElementById('dropzone');
const fileInput = document.getElementById('fileInput');
const previewContainer = document.getElementById('previewContainer');
const previewImage = document.getElementById('previewImage');
const fileName = document.getElementById('fileName');
const removeImageBtn = document.getElementById('removeImage');
const errorMessage = document.getElementById('errorMessage');
const errorText = document.getElementById('errorText');
const findStylesBtn = document.getElementById('findStylesBtn');
const loadingState = document.getElementById('loadingState');
const emptyState = document.getElementById('emptyState');
const recommendationsGrid = document.getElementById('recommendationsGrid');
const themeToggle = document.getElementById('themeToggle');
const mouseGlow = document.getElementById('mouseGlow');
const statusRegion = document.getElementById('status');

// ==================== CONFIGURATION ====================
const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png'];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

// API Configuration - Auto-detect production vs local
// Update PRODUCTION_API_URL after deploying your backend to Render
const PRODUCTION_API_URL = 'https://fashion-flux-backend.onrender.com';  // <-- UPDATE THIS after deployment
const LOCAL_API_URL = 'http://127.0.0.1:8080';  // Local development port

// Auto-detect: if frontend is served from localhost, use local backend
const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' || window.location.protocol === 'file:';
const API_BASE_URL = isLocal ? LOCAL_API_URL : PRODUCTION_API_URL;
const API_ENDPOINT = `${API_BASE_URL}/recommend`;

console.log(`Fashion Flux API: ${API_BASE_URL} (${isLocal ? 'local' : 'production'})`);

// ==================== STATE ====================
let uploadedFile = null;

// ==================== UTILITY FUNCTIONS ====================

function isValidFileType(file) {
    return ALLOWED_TYPES.includes(file.type);
}

function isValidFileSize(file) {
    return file.size <= MAX_FILE_SIZE;
}

function showError(message) {
    errorText.textContent = message;
    errorMessage.style.display = 'flex';
    setTimeout(() => hideError(), 5000);
}

function hideError() {
    errorMessage.style.display = 'none';
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function updateStatus(message) {
    if (statusRegion) statusRegion.textContent = message;
}

// ==================== FILE HANDLING ====================

function handleFile(file) {
    hideError();

    if (!isValidFileType(file)) {
        showError('Invalid file type. Please upload a JPG, JPEG, or PNG image.');
        return;
    }

    if (!isValidFileSize(file)) {
        showError(`File is too large. Maximum size is ${formatFileSize(MAX_FILE_SIZE)}.`);
        return;
    }

    uploadedFile = file;

    const reader = new FileReader();
    reader.onload = function(e) {
        previewImage.src = e.target.result;
        fileName.textContent = `${file.name} (${formatFileSize(file.size)})`;
        dropzone.style.display = 'none';
        previewContainer.style.display = 'block';
        findStylesBtn.disabled = false;
    };
    reader.readAsDataURL(file);
}

function removeUploadedImage() {
    uploadedFile = null;
    previewImage.src = '';
    fileName.textContent = '';
    fileInput.value = '';
    dropzone.style.display = 'block';
    previewContainer.style.display = 'none';
    findStylesBtn.disabled = true;
    hideError();
}

// ==================== RECOMMENDATION CARDS ====================

function createFashionCard(item, index) {
    const card = document.createElement('div');
    card.className = 'fashion-card';

    const imageUrl = `${API_BASE_URL}/${item.image_url}`;
    const filename = item.image_url.split('/').pop().replace(/\.[^/.]+$/, '');
    const title = `Style #${filename}`;
    const similarityPercent = Math.round(item.similarity);

    card.innerHTML = `
        <div class="fashion-card__image">
            <img src="${imageUrl}" alt="${title}" loading="lazy"
                 onerror="this.src='https://via.placeholder.com/400x600?text=Image+Not+Found'">
            <span class="fashion-card__badge">${similarityPercent}% Match</span>
        </div>
        <div class="fashion-card__content">
            <h3 class="fashion-card__title">${title}</h3>
            <p class="fashion-card__category">Similar Style</p>
        </div>
    `;

    // Add hover tilt effect
    card.tabIndex = 0;
    card.setAttribute('role', 'article');
    card.setAttribute('aria-label', `Style recommendation, ${similarityPercent}% match`);

    card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        const rx = (py - 0.5) * 6;
        const ry = (px - 0.5) * -6;
        card.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg) translateZ(0)`;
    });

    card.addEventListener('pointerleave', () => {
        card.style.transform = '';
    });

    return card;
}

function displayRecommendations(recommendations) {
    recommendationsGrid.innerHTML = '';

    recommendations.forEach((item, index) => {
        const card = createFashionCard(item, index);
        card.style.animationDelay = `${index * 80}ms`;
        recommendationsGrid.appendChild(card);
    });

    recommendationsGrid.style.display = 'grid';
    emptyState.style.display = 'none';
}

// ==================== API CALL ====================

async function processAndShowRecommendations() {
    // Disable button and show loading
    findStylesBtn.disabled = true;
    findStylesBtn.querySelector('.btn__text').style.display = 'none';
    findStylesBtn.querySelector('.btn__loader').style.display = 'inline-flex';

    loadingState.style.display = 'block';
    emptyState.style.display = 'none';
    recommendationsGrid.style.display = 'none';

    // Scroll to recommendations section
    document.getElementById('recommendations').scrollIntoView({
        behavior: 'smooth',
        block: 'start'
    });

    updateStatus('Uploading image...');

    try {
        const formData = new FormData();
        formData.append('file', uploadedFile);

        updateStatus('Analyzing your style with AI...');

        const response = await fetch(API_ENDPOINT, {
            method: 'POST',
            body: formData
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.detail || `Server error: ${response.status}`);
        }

        const data = await response.json();
        console.log('API Response:', data);

        updateStatus('Curating recommendations...');
        await new Promise(resolve => setTimeout(resolve, 300));

        loadingState.style.display = 'none';
        findStylesBtn.disabled = false;
        findStylesBtn.querySelector('.btn__text').style.display = 'inline';
        findStylesBtn.querySelector('.btn__loader').style.display = 'none';

        if (data.recommendations && data.recommendations.length > 0) {
            displayRecommendations(data.recommendations);
            updateStatus(`Found ${data.recommendations.length} style matches!`);
        } else {
            throw new Error('No recommendations found');
        }

    } catch (error) {
        console.error('API Error:', error);

        loadingState.style.display = 'none';
        findStylesBtn.disabled = false;
        findStylesBtn.querySelector('.btn__text').style.display = 'inline';
        findStylesBtn.querySelector('.btn__loader').style.display = 'none';
        emptyState.style.display = 'block';

        let errorMsg = 'Failed to get recommendations. ';
        if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
            errorMsg += 'Please make sure the backend server is running at ' + API_BASE_URL;
        } else {
            errorMsg += error.message;
        }

        showError(errorMsg);
        updateStatus('Error: ' + error.message);
    }
}

// ==================== THEME ====================

function initTheme() {
    const saved = localStorage.getItem('ff-theme');
    if (saved === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
        themeToggle.textContent = '☀️';
        themeToggle.setAttribute('aria-pressed', 'true');
    }
}

themeToggle.addEventListener('click', () => {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    if (isDark) {
        document.documentElement.removeAttribute('data-theme');
        localStorage.removeItem('ff-theme');
        themeToggle.textContent = '🌙';
        themeToggle.setAttribute('aria-pressed', 'false');
    } else {
        document.documentElement.setAttribute('data-theme', 'dark');
        localStorage.setItem('ff-theme', 'dark');
        themeToggle.textContent = '☀️';
        themeToggle.setAttribute('aria-pressed', 'true');
    }
});

// ==================== MOUSE GLOW ====================

let lastMouseMove = 0;
window.addEventListener('pointermove', (e) => {
    document.documentElement.classList.add('has-pointer');
    const now = performance.now();
    if (now - lastMouseMove < 8) return;
    lastMouseMove = now;
    mouseGlow.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
});

window.addEventListener('pointerleave', () => {
    mouseGlow.style.opacity = '0';
});

// ==================== EVENT LISTENERS ====================

// Dropzone click
dropzone.addEventListener('click', () => fileInput.click());

// Keyboard accessibility for dropzone
dropzone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fileInput.click();
    }
});

// File input change
fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) handleFile(file);
});

// Drag and drop
dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('dragover');
});

dropzone.addEventListener('dragleave', (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
});

dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
});

// Remove image button
removeImageBtn.addEventListener('click', removeUploadedImage);

// Find styles button
findStylesBtn.addEventListener('click', () => {
    if (uploadedFile) processAndShowRecommendations();
});

// Smooth scroll for nav links
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function(e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute('href'));
        if (target) {
            target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    });
});

// ==================== SCROLL ANIMATIONS ====================

function setupScrollAnimations() {
    const story = document.querySelector('.story');
    const cardsContainer = document.getElementById('recommendationsGrid');

    const observerOptions = { threshold: 0.12 };

    const storyObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                story.classList.add('is-visible');
                storyObserver.unobserve(entry.target);
            }
        });
    }, observerOptions);

    if (story) storyObserver.observe(story);

    const cardsObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('is-visible');
                cardsObserver.unobserve(entry.target);
            }
        });
    }, { threshold: 0.2 });

    const gridObserver = new MutationObserver((mutations) => {
        mutations.forEach(m => {
            if (m.addedNodes && m.addedNodes.length) {
                m.addedNodes.forEach(node => {
                    if (node.classList && node.classList.contains('fashion-card')) {
                        cardsObserver.observe(node);
                    }
                });
            }
        });
    });

    gridObserver.observe(cardsContainer, { childList: true });
}

// ==================== INITIALIZATION ====================

document.addEventListener('DOMContentLoaded', () => {
    console.log('Fashion Flux initialized successfully! ✦');
    initTheme();
    setupScrollAnimations();
});
