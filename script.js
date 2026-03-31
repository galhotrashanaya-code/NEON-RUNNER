// DOM Elements
const gameContainer = document.getElementById('game-container');
const player = document.getElementById('player');
const scrollingBg = document.getElementById('scrolling-bg');
const scoreDisplay = document.getElementById('score');
const highScoreDisplay = document.getElementById('high-score');
const finalScoreDisplay = document.getElementById('final-score');
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const pauseScreen = document.getElementById('pause-screen');

// UI Buttons
const startBtn = document.getElementById('start-btn');
const gameOverBtn = document.getElementById('game-over-btn');
const themeBtn = document.getElementById('theme-btn');
const colorBtn = document.getElementById('color-btn');
const pauseBtn = document.getElementById('pause-btn');
const homeBtn = document.getElementById('home-btn');
const resumeBtnOverlay = document.getElementById('resume-btn-overlay');

// Feedback Elements
const feedbackBtnOverlay = document.getElementById('feedback-btn-overlay');
const feedbackScreen = document.getElementById('feedback-screen');
const closeFeedbackBtn = document.getElementById('close-feedback-btn');
const feedbackForm = document.getElementById('feedback-form');
const fbSuccess = document.getElementById('fb-success');

// Physics & Game state variables
let isGameRunning = false;
let isPaused = false;
let animationId;
let lastTime = 0;
let score = 0;
let highScore = localStorage.getItem('neonRunnerHighScore') || 0;

// Player properties
let playerBottom = 0;
let playerVelocityY = 0;
let isJumping = false;

// Obstacle tracking
let obstacles = [];
let obstacleTimer = 0;
let nextObstacleInterval = 1000;

// Speeds
let baseSpeed = 6;
let speedMultiplier = 1; 
let bgPos = 0;

// Constants mapping the larger 400px tall screen
const GRAVITY = -0.7;
const JUMP_STRENGTH = 16;
const PLAYER_LEFT = 80;
const PLAYER_SIZE = 44;

// High Score initialize
highScoreDisplay.innerText = Math.floor(highScore);

// --- Audio System (Synthesized sounds) ---
const AudioContext = window.AudioContext || window.webkitAudioContext;
let audioCtx;

function initAudio() {
    if (!audioCtx) audioCtx = new AudioContext();
    if (audioCtx.state === 'suspended') audioCtx.resume();
}

function playSound(type) {
    if (!audioCtx || isPaused) return; // don't play sounds while paused
    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    
    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);
    
    if (type === 'jump') {
        oscillator.type = 'square';
        oscillator.frequency.setValueAtTime(300, audioCtx.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(500, audioCtx.currentTime + 0.1);
        gainNode.gain.setValueAtTime(0.05, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.15);
        oscillator.start(audioCtx.currentTime);
        oscillator.stop(audioCtx.currentTime + 0.15);
    } 
    else if (type === 'crash') {
        oscillator.type = 'sawtooth';
        oscillator.frequency.setValueAtTime(150, audioCtx.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(40, audioCtx.currentTime + 0.3);
        gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.3);
        oscillator.start(audioCtx.currentTime);
        oscillator.stop(audioCtx.currentTime + 0.3);
    }
}

// --- Player & Obstacles Functions ---

function jump() {
    if (!isGameRunning || isPaused) return;
    if (!isJumping) {
        isJumping = true;
        playerVelocityY = JUMP_STRENGTH;
        playSound('jump');
    }
}

function goHome() {
    isGameRunning = false;
    isPaused = false;
    cancelAnimationFrame(animationId);
    
    // Clear obstacles
    obstacles.forEach(obs => obs.elem.remove());
    obstacles = [];
    
    // Reset visual state
    score = 0;
    scoreDisplay.innerText = '0';
    playerBottom = 0;
    player.style.bottom = '0px';
    scrollingBg.style.transform = `translateX(0px)`;
    
    // Show start screen and hide others
    gameOverScreen.style.display = 'none';
    pauseScreen.style.display = 'none';
    feedbackScreen.style.display = 'none';
    startScreen.style.display = 'flex';
    pauseBtn.innerText = 'Pause';
}

function spawnObstacle() {
    const obsElem = document.createElement('div');
    obsElem.classList.add('obstacle');
    
    // Vary size
    const isTall = Math.random() > 0.7; 
    const height = isTall ? 75 : 50;
    const width = 30;
    const containerWidth = gameContainer.clientWidth;
    
    obsElem.style.height = height + 'px';
    obsElem.style.width = width + 'px';
    obsElem.style.left = containerWidth + 'px';
    
    gameContainer.appendChild(obsElem);
    
    obstacles.push({
        elem: obsElem,
        x: containerWidth,
        width: width,
        height: height
    });
}

function resetGame() {
    initAudio(); 
    
    obstacles.forEach(obs => obs.elem.remove());
    obstacles = [];
    
    score = 0;
    scoreDisplay.innerText = '0';
    speedMultiplier = 1;
    playerBottom = 0;
    playerVelocityY = 0;
    isJumping = false;
    obstacleTimer = 0;
    nextObstacleInterval = 1200;
    bgPos = 0;
    isPaused = false;
    
    player.style.bottom = '0px';
    scrollingBg.style.transform = `translateX(0px)`;
    
    startScreen.style.display = 'none';
    gameOverScreen.style.display = 'none';
    pauseScreen.style.display = 'none';
    feedbackScreen.style.display = 'none';
    pauseBtn.innerText = 'Pause';
    
    lastTime = performance.now();
    isGameRunning = true;
    animationId = requestAnimationFrame(gameLoop);
}

function gameOver() {
    isGameRunning = false;
    cancelAnimationFrame(animationId);
    playSound('crash');
    
    const finalScore = Math.floor(score);
    finalScoreDisplay.innerText = finalScore;
    
    if (finalScore > highScore) {
        highScore = finalScore;
        localStorage.setItem('neonRunnerHighScore', highScore);
        highScoreDisplay.innerText = highScore;
    }
    
    gameOverScreen.style.display = 'flex';
}

function togglePause() {
    if (!isGameRunning) return;
    isPaused = !isPaused;
    
    if (isPaused) {
        pauseBtn.innerText = 'Resume';
        pauseScreen.style.display = 'flex';
        feedbackScreen.style.display = 'none';
    } else {
        pauseBtn.innerText = 'Pause';
        pauseScreen.style.display = 'none';
        feedbackScreen.style.display = 'none';
    }
}

// --- Main Game Cycle ---
function gameLoop(currentTime) {
    if (!isGameRunning) return;
    
    // If paused, keep lastTime synced with realistic time but don't compute physics
    if (isPaused) {
        lastTime = currentTime;
        animationId = requestAnimationFrame(gameLoop);
        return; 
    }
    
    const deltaTime = currentTime - lastTime;
    lastTime = currentTime;
    
    const dtCapped = Math.min(deltaTime, 32); 
    const timeScale = dtCapped / 16.66;
    
    // Player Gravity
    playerVelocityY += GRAVITY * timeScale;
    playerBottom += playerVelocityY * timeScale;
    
    if (playerBottom <= 0) {
        playerBottom = 0;
        playerVelocityY = 0;
        isJumping = false; 
    }
    player.style.bottom = playerBottom + 'px';
    
    // Difficulty & Score
    speedMultiplier += dtCapped * 0.00003; 
    score += dtCapped * 0.012;
    scoreDisplay.innerText = Math.floor(score);
    
    const currentObjSpeed = baseSpeed * speedMultiplier * timeScale;
    const containerWidth = gameContainer.clientWidth;
    
    // Background Parallax
    bgPos -= currentObjSpeed * 0.3; 
    if (bgPos <= -50) bgPos += 50; // Grid is 50x50
    scrollingBg.style.transform = `translateX(${bgPos}px)`;
    
    // Obstacle Logic
    obstacleTimer += dtCapped;
    if (obstacleTimer >= nextObstacleInterval) {
        spawnObstacle();
        obstacleTimer = 0;
        
        // Randomize
        const minInterval = 850;
        const maxInterval = 1800;
        nextObstacleInterval = Math.random() * (maxInterval - minInterval) + minInterval;
    }
    
    for (let i = 0; i < obstacles.length; i++) {
        const obs = obstacles[i];
        obs.x -= currentObjSpeed; 
        obs.elem.style.left = obs.x + 'px'; 
        
        // AABB Collision bounds checking 
        // Generous 6px forgivenss bounds for better UX
        const playerRight = PLAYER_LEFT + PLAYER_SIZE - 6;
        const playerLeft = PLAYER_LEFT + 6;
        const playerTop = playerBottom + PLAYER_SIZE - 6;
        const playerBot = playerBottom;
        
        const obsLeft = obs.x;
        const obsRight = obs.x + obs.width;
        const obsTop = obs.height - 6;
        
        if (playerRight > obsLeft && playerLeft < obsRight && playerBot < obsTop) {
            gameOver();
            return;
        }
        
        if (obs.x + obs.width < -30) {
            obs.elem.remove();
            obstacles.splice(i, 1);
            i--; 
        }
    }
    
    animationId = requestAnimationFrame(gameLoop);
}

// --- User Interaction Listeners ---

window.addEventListener('keydown', (e) => {
    // Avoid triggering jumps when filling feedback form
    const isInputFocused = document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA';
    if (isInputFocused) return;

    if (e.code === 'Space' || e.code === 'ArrowUp') {
        e.preventDefault(); 
        jump();
    }
    if (e.code === 'Escape') {
        togglePause();
    }
});

gameContainer.addEventListener('touchstart', (e) => {
    e.preventDefault();
    jump();
}, { passive: false });

startBtn.addEventListener('click', resetGame);
gameOverBtn.addEventListener('click', resetGame);
pauseBtn.addEventListener('click', togglePause);
resumeBtnOverlay.addEventListener('click', togglePause);
homeBtn.addEventListener('click', goHome);

// --- Feedback Overlay Logic ---
feedbackBtnOverlay.addEventListener('click', () => {
    pauseScreen.style.display = 'none';
    feedbackScreen.style.display = 'flex';
});

closeFeedbackBtn.addEventListener('click', () => {
    feedbackScreen.style.display = 'none';
    pauseScreen.style.display = 'flex';
});

// --- Theme Change Logic ---
let isLightMode = false;
themeBtn.addEventListener('click', () => {
    isLightMode = !isLightMode;
    if (isLightMode) {
        document.body.classList.add('light-theme');
    } else {
        document.body.classList.remove('light-theme');
    }
});

// --- Player Color Switcher ---
const rootConfig = document.documentElement;
const playerColors = [
    '#00f2fe', // Default Cyan
    '#ff0844', // Red
    '#00ff87', // Neon Green
    '#ffd700', // Gold
    '#b829ea', // Purple
    '#ff7518', // Orange
];
let currentColorIdx = 0;

colorBtn.addEventListener('click', () => {
    currentColorIdx = (currentColorIdx + 1) % playerColors.length;
    rootConfig.style.setProperty('--player-color', playerColors[currentColorIdx]);
});

// --- Feedback Handling ---
feedbackForm.addEventListener('submit', (e) => {
    e.preventDefault(); // Prevent form from reloading page
    
    // Simulate submitting
    feedbackForm.reset();
    fbSuccess.style.display = 'block';
    feedbackForm.style.display = 'none';
    
    setTimeout(() => {
        fbSuccess.style.display = 'none';
        feedbackForm.style.display = 'flex';
        feedbackScreen.style.display = 'none';
        pauseScreen.style.display = 'flex';
    }, 2000);
});
