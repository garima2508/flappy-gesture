const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// UI Elements
const loadingOverlay = document.getElementById('loadingOverlay');
const loadingProgress = document.getElementById('loadingProgress');
const loadingBird = document.getElementById('loadingBird');

const homeOverlay = document.getElementById('homeOverlay');
const homePlayBtn = document.getElementById('homePlayBtn');
const homeSettingsBtn = document.getElementById('homeSettingsBtn');

const modeOverlay = document.getElementById('modeOverlay');
const selectNormalBtn = document.getElementById('selectNormalBtn');
const selectGestureBtn = document.getElementById('selectGestureBtn');
const backToHomeBtn = document.getElementById('backToHomeBtn');

const gestureModalOverlay = document.getElementById('gestureModalOverlay');
const startGestureGameBtn = document.getElementById('startGestureGameBtn');

const settingsOverlay = document.getElementById('settingsOverlay');
const toggleSound = document.getElementById('toggleSound');
const toggleMusic = document.getElementById('toggleMusic');
const saveSettingsBtn = document.getElementById('saveSettingsBtn');

const gameOverOverlay = document.getElementById('gameOverOverlay');
const finalScore = document.getElementById('finalScore');
const highScoreBoard = document.getElementById('highScoreBoard');
const restartBtn = document.getElementById('restartBtn');
const mainMenuBtn = document.getElementById('mainMenuBtn');

const webcamElement = document.getElementById('webcam');
const webcamContainer = document.getElementById('webcamContainer');
const gestureStatus = document.getElementById('gestureStatus');

// Audio Engine (Web Audio SFX + Uploaded Audio Track)
let audioCtx = null;
let soundEnabled = true;
let musicEnabled = true;

const bgAudio = new Audio('uploads/bgm.mp3');
bgAudio.loop = true;
bgAudio.volume = 0.3;

function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
}

function playSound(type) {
  if (!soundEnabled || !audioCtx) return;
  
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  const now = audioCtx.currentTime;

  if (type === 'flap') {
    osc.frequency.setValueAtTime(400, now);
    osc.frequency.exponentialRampToValueAtTime(800, now + 0.1);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
    osc.start(now);
    osc.stop(now + 0.1);
  } else if (type === 'hit') {
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.35);
    gain.gain.setValueAtTime(0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.35);
    osc.start(now);
    osc.stop(now + 0.35);
  } else if (type === 'milestone') {
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(523.25, now);
    osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.3);
    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
    osc.start(now);
    osc.stop(now + 0.3);
  }
}

function startBackgroundMusic() {
  if (!musicEnabled) return;
  bgAudio.currentTime = 0;
  bgAudio.play().catch(err => {
    console.log('Background music waiting for user interaction or uploads/bgm.mp3');
  });
}

function stopBackgroundMusic() {
  bgAudio.pause();
}

// Session-based High Score Management
let highScore = parseInt(sessionStorage.getItem('flappyHighScore')) || 0;

function updateHighScore() {
  if (score > highScore) {
    highScore = score;
    sessionStorage.setItem('flappyHighScore', highScore);
  }
}

// Game State Variables
let gameMode = 'normal'; // 'normal' or 'gesture'
let isPlaying = false;
let score = 0;
let lastMilestone = 0;

// Speeds normalized to per-second values for Delta Time calculations
let baseSpeed = 120; // 120 pixels per second
let currentSpeed = baseSpeed;

const bird = {
  x: canvas.width / 2,
  y: canvas.height / 2,
  radius: 16,
  velocity: 0,
  gravity: 600,       // Gravity acceleration in px/s^2
  jumpPower: -240,    // Jump velocity in px/s
  gestureSpeed: 300,  // Gesture move speed in px/s
  gestureVelocity: 0,
  hoverMode: false
};

let obstacles = [];
const obstacleWidth = 60;
const gapHeight = 175;

// Delta Time Tracker
let lastFrameTime = 0;
let obstacleTimer = 0;

// MediaPipe Hand Detection
let camera = null;
let hands = null;

function setupMediaPipe() {
  hands = new Hands({
    locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
  });

  hands.setOptions({
    maxNumHands: 1,
    modelComplexity: 1,
    minDetectionConfidence: 0.6,
    minTrackingConfidence: 0.6
  });

  hands.onResults(onHandResults);

  camera = new Camera(webcamElement, {
    onFrame: async () => {
      if (gameMode === 'gesture' && isPlaying) {
        await hands.send({ image: webcamElement });
      }
    },
    width: 320,
    height: 240
  });
}

function onHandResults(results) {
  if (!results.multiHandLandmarks || results.multiHandLandmarks.length === 0) {
    gestureStatus.textContent = 'No Hand Detected';
    bird.gestureVelocity = 0;
    bird.hoverMode = false;
    return;
  }

  const landmarks = results.multiHandLandmarks[0];
  const isExtended = (tipIdx, pipIdx) => landmarks[tipIdx].y < landmarks[pipIdx].y;

  const indexExtended = isExtended(8, 6);
  const middleExtended = isExtended(12, 10);
  const ringExtended = isExtended(16, 14);
  const pinkyExtended = isExtended(20, 18);

  const extendedCount = [indexExtended, middleExtended, ringExtended, pinkyExtended].filter(Boolean).length;

  bird.hoverMode = false;
  if (extendedCount >= 3) {
    gestureStatus.textContent = '✋ Open Palm (UP)';
    bird.gestureVelocity = -bird.gestureSpeed;
  } else if (extendedCount === 0) {
    gestureStatus.textContent = '✊ Fist (HOVER)';
    bird.gestureVelocity = 0;
    bird.hoverMode = true;
  } else if (indexExtended && extendedCount === 1) {
    gestureStatus.textContent = '☝️ One Finger (DOWN)';
    bird.gestureVelocity = bird.gestureSpeed;
  } else {
    gestureStatus.textContent = 'Holding';
    bird.gestureVelocity = 0;
  }
}

// LOADING SCREEN ANIMATION
function runLoadingScreen() {
  let progress = 0;
  const interval = setInterval(() => {
    progress += 4;
    loadingProgress.style.width = `${progress}%`;
    loadingBird.style.left = `${progress}%`;

    if (progress >= 100) {
      clearInterval(interval);
      setTimeout(() => {
        loadingOverlay.classList.add('hidden');
        homeOverlay.classList.remove('hidden');
      }, 300);
    }
  }, 50);
}

// UI EVENT LISTENERS
homePlayBtn.addEventListener('click', () => {
  initAudio();
  homeOverlay.classList.add('hidden');
  modeOverlay.classList.remove('hidden');
});

homeSettingsBtn.addEventListener('click', () => {
  initAudio();
  homeOverlay.classList.add('hidden');
  settingsOverlay.classList.remove('hidden');
});

saveSettingsBtn.addEventListener('click', () => {
  soundEnabled = toggleSound.checked;
  musicEnabled = toggleMusic.checked;

  if (musicEnabled && isPlaying) {
    startBackgroundMusic();
  } else {
    stopBackgroundMusic();
  }

  settingsOverlay.classList.add('hidden');
  homeOverlay.classList.remove('hidden');
});

backToHomeBtn.addEventListener('click', () => {
  modeOverlay.classList.add('hidden');
  homeOverlay.classList.remove('hidden');
});

selectNormalBtn.addEventListener('click', () => {
  gameMode = 'normal';
  webcamContainer.classList.add('hidden');
  startGame();
});

selectGestureBtn.addEventListener('click', () => {
  gameMode = 'gesture';
  modeOverlay.classList.add('hidden');
  gestureModalOverlay.classList.remove('hidden');

  if (!camera) {
    setupMediaPipe();
    camera.start();
  }
});

startGestureGameBtn.addEventListener('click', () => {
  gestureModalOverlay.classList.add('hidden');
  webcamContainer.classList.remove('hidden');
  startGame();
});

restartBtn.addEventListener('click', () => {
  gameOverOverlay.classList.add('hidden');
  startGame();
});

mainMenuBtn.addEventListener('click', () => {
  gameOverOverlay.classList.add('hidden');
  homeOverlay.classList.remove('hidden');
});

// Controls (Mouse, Touch, and Spacebar)
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && gameMode === 'normal' && isPlaying) {
    bird.velocity = bird.jumpPower;
    playSound('flap');
  }
});

canvas.addEventListener('mousedown', (e) => {
  if (gameMode === 'normal' && isPlaying) {
    bird.velocity = bird.jumpPower;
    playSound('flap');
  }
});

canvas.addEventListener('touchstart', (e) => {
  if (gameMode === 'normal' && isPlaying) {
    e.preventDefault();
    bird.velocity = bird.jumpPower;
    playSound('flap');
  }
}, { passive: false });

function startGame() {
  initAudio();
  modeOverlay.classList.add('hidden');
  resetGame();
  isPlaying = true;
  startBackgroundMusic();
  lastFrameTime = performance.now();
  requestAnimationFrame(gameLoop);
}

function resetGame() {
  score = 0;
  lastMilestone = 0;
  currentSpeed = baseSpeed;
  bird.y = canvas.height / 2;
  bird.velocity = 0;
  bird.gestureVelocity = 0;
  bird.hoverMode = false;
  obstacles = [];
  obstacleTimer = 0;
}

function spawnObstacle() {
  const topHeight = Math.floor(Math.random() * (canvas.height - gapHeight - 120)) + 40;
  obstacles.push({
    x: canvas.width,
    topHeight: topHeight,
    passed: false
  });
}

function update(deltaTime) {
  // Speed increases by +30 px/s every 100 points
  currentSpeed = baseSpeed + Math.floor(score / 100) * 30;

  // Bird Physics adjusted by deltaTime (seconds passed)
  if (gameMode === 'normal') {
    bird.velocity += bird.gravity * deltaTime;
    bird.y += bird.velocity * deltaTime;
  } else if (gameMode === 'gesture') {
    if (!bird.hoverMode) {
      bird.y += bird.gestureVelocity * deltaTime;
    }
  }

  // Screen Boundaries
  if (bird.y - bird.radius <= 0) {
    bird.y = bird.radius;
    bird.velocity = 0;
  }
  if (bird.y + bird.radius >= canvas.height) {
    gameOver();
  }

  // Time-based Obstacle Spawning (Spawns an obstacle every 2.2 seconds / current speed modifier)
  obstacleTimer += deltaTime;
  const spawnTime = Math.max(1.2, 2.5 - (currentSpeed - baseSpeed) / 100);
  if (obstacleTimer >= spawnTime) {
    spawnObstacle();
    obstacleTimer = 0;
  }

  // Move Obstacles independently of frame rate
  for (let i = obstacles.length - 1; i >= 0; i--) {
    let obs = obstacles[i];
    obs.x -= currentSpeed * deltaTime;

    const inHorizontalRange = bird.x + bird.radius > obs.x && bird.x - bird.radius < obs.x + obstacleWidth;
    const hitTop = bird.y - bird.radius < obs.topHeight;
    const hitBottom = bird.y + bird.radius > obs.topHeight + gapHeight;

    if (inHorizontalRange && (hitTop || hitBottom)) {
      gameOver();
    }

    if (!obs.passed && obs.x + obstacleWidth < bird.x) {
      obs.passed = true;
      score += 10;
      updateHighScore();

      if (score > 0 && score % 100 === 0 && score !== lastMilestone) {
        lastMilestone = score;
        playSound('milestone');
      }
    }

    if (obs.x + obstacleWidth < 0) {
      obstacles.splice(i, 1);
    }
  }
}

function gameOver() {
  playSound('hit');
  stopBackgroundMusic();
  isPlaying = false;
  updateHighScore();
  finalScore.textContent = `Score: ${score}`;
  highScoreBoard.textContent = `Best: ${highScore}`;
  gameOverOverlay.classList.remove('hidden');
}

function drawBackground() {
  let skyGradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  skyGradient.addColorStop(0, '#38bdf8');
  skyGradient.addColorStop(1, '#bae6fd');
  ctx.fillStyle = skyGradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  const cloudOffset = (Date.now() / 10) % canvas.width;
  
  ctx.beginPath();
  ctx.arc(canvas.width - cloudOffset, 100, 25, 0, Math.PI * 2);
  ctx.arc(canvas.width - cloudOffset + 25, 90, 35, 0, Math.PI * 2);
  ctx.arc(canvas.width - cloudOffset + 55, 100, 25, 0, Math.PI * 2);
  ctx.fill();
}

function draw() {
  drawBackground();

  obstacles.forEach((obs) => {
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(obs.x, 0, obstacleWidth, obs.topHeight);
    ctx.fillStyle = '#15803d';
    ctx.fillRect(obs.x - 4, obs.topHeight - 20, obstacleWidth + 8, 20);

    const bottomY = obs.topHeight + gapHeight;
    const bottomHeight = canvas.height - bottomY;
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(obs.x, bottomY, obstacleWidth, bottomHeight);
    ctx.fillStyle = '#15803d';
    ctx.fillRect(obs.x - 4, bottomY, obstacleWidth + 8, 20);
  });

  // Draw Bird
  ctx.save();
  ctx.translate(bird.x, bird.y);
  
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(0, 0, bird.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#000';
  ctx.stroke();

  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(6, -4, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#000';
  ctx.beginPath();
  ctx.arc(8, -4, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.moveTo(10, 2);
  ctx.lineTo(20, 6);
  ctx.lineTo(10, 10);
  ctx.closePath();
  ctx.fill();

  ctx.restore();

  // Score HUD
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 4;
  ctx.font = '800 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeText(`Score: ${score}  |  Best: ${highScore}`, canvas.width / 2, 45);
  ctx.fillText(`Score: ${score}  |  Best: ${highScore}`, canvas.width / 2, 45);
}

function gameLoop(timestamp) {
  if (!isPlaying) return;

  // Calculate Delta Time in seconds
  let deltaTime = (timestamp - lastFrameTime) / 1000;
  lastFrameTime = timestamp;

  // Cap delta time to prevent huge jumps if browser tab loses focus
  if (deltaTime > 0.1) deltaTime = 0.1;

  update(deltaTime);
  draw();
  requestAnimationFrame(gameLoop);
}

runLoadingScreen();