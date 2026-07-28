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
const restartBtn = document.getElementById('restartBtn');
const mainMenuBtn = document.getElementById('mainMenuBtn');

const webcamElement = document.getElementById('webcam');
const webcamContainer = document.getElementById('webcamContainer');
const gestureStatus = document.getElementById('gestureStatus');

// Audio Engine (SFX + Background Music Loop)
let audioCtx = null;
let soundEnabled = true;
let musicEnabled = true;
let bgMusicInterval = null;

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
    osc.frequency.setValueAtTime(659.25, now + 0.1);
    osc.frequency.setValueAtTime(783.99, now + 0.2);
    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.45);
    osc.start(now);
    osc.stop(now + 0.45);
  }
}

function startBackgroundMusic() {
  stopBackgroundMusic();
  if (!musicEnabled) return;

  initAudio();

  const notes = [261.63, 329.63, 392.00, 523.25, 392.00, 329.63];
  let noteIdx = 0;

  bgMusicInterval = setInterval(() => {
    if (!musicEnabled || !audioCtx || !isPlaying) return;
    
    try {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(notes[noteIdx], audioCtx.currentTime);
      gain.gain.setValueAtTime(0.05, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.22);
      
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      
      osc.start();
      osc.stop(audioCtx.currentTime + 0.22);

      noteIdx = (noteIdx + 1) % notes.length;
    } catch (e) {
      console.log('Audio playback waiting for interaction');
    }
  }, 250);
}

function stopBackgroundMusic() {
  if (bgMusicInterval) {
    clearInterval(bgMusicInterval);
    bgMusicInterval = null;
  }
}

// Game State Variables
let gameMode = 'normal';
let isPlaying = false;
let score = 0;
let lastMilestone = 0;

let baseSpeed = 1.4;
let currentSpeed = baseSpeed;

const bird = {
  x: canvas.width / 2,
  y: canvas.height / 2,
  radius: 16,
  velocity: 0,
  gravity: 0.18,
  jumpPower: -4.0,
  gestureVelocity: 0
};

let obstacles = [];
const obstacleWidth = 60;
const gapHeight = 175;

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
    return;
  }

  const landmarks = results.multiHandLandmarks[0];
  const isExtended = (tipIdx, pipIdx) => landmarks[tipIdx].y < landmarks[pipIdx].y;

  const indexExtended = isExtended(8, 6);
  const middleExtended = isExtended(12, 10);
  const ringExtended = isExtended(16, 14);
  const pinkyExtended = isExtended(20, 18);

  const extendedCount = [indexExtended, middleExtended, ringExtended, pinkyExtended].filter(Boolean).length;

  if (extendedCount >= 3) {
    gestureStatus.textContent = '✋ Open Palm (UP)';
    bird.gestureVelocity = -3.8;
  } else if (extendedCount === 0) {
    gestureStatus.textContent = '✊ Fist (HOVER)';
    bird.gestureVelocity = 0;
  } else if (indexExtended && extendedCount === 1) {
    gestureStatus.textContent = '☝️ One Finger (DOWN)';
    bird.gestureVelocity = 3.8;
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
  // Show Instruction Modal first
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

// Controls
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && gameMode === 'normal' && isPlaying) {
    bird.velocity = bird.jumpPower;
    playSound('flap');
  }
});

canvas.addEventListener('mousedown', () => {
  if (gameMode === 'normal' && isPlaying) {
    bird.velocity = bird.jumpPower;
    playSound('flap');
  }
});

function startGame() {
  initAudio();
  modeOverlay.classList.add('hidden');
  resetGame();
  isPlaying = true;
  startBackgroundMusic();
  requestAnimationFrame(gameLoop);
}

function resetGame() {
  score = 0;
  lastMilestone = 0;
  currentSpeed = baseSpeed;
  bird.y = canvas.height / 2;
  bird.velocity = 0;
  bird.gestureVelocity = 0;
  obstacles = [];
  frameCounter = 0;
}

function spawnObstacle() {
  const topHeight = Math.floor(Math.random() * (canvas.height - gapHeight - 120)) + 40;
  obstacles.push({
    x: canvas.width,
    topHeight: topHeight,
    passed: false
  });
}

let frameCounter = 0;

function update() {
  // Speed increases by +0.4 every 100 points
  currentSpeed = baseSpeed + Math.floor(score / 100) * 0.4;

  if (gameMode === 'normal') {
    bird.velocity += bird.gravity;
    bird.y += bird.velocity;
  } else {
    bird.y += bird.gestureVelocity;
  }

  if (bird.y - bird.radius <= 0) {
    bird.y = bird.radius;
    bird.velocity = 0;
  }
  if (bird.y + bird.radius >= canvas.height) {
    gameOver();
  }

  frameCounter++;
  const spawnInterval = Math.max(120, Math.floor(200 - currentSpeed * 12));
  if (frameCounter % spawnInterval === 0) {
    spawnObstacle();
  }

  for (let i = obstacles.length - 1; i >= 0; i--) {
    let obs = obstacles[i];
    obs.x -= currentSpeed;

    const inHorizontalRange = bird.x + bird.radius > obs.x && bird.x - bird.radius < obs.x + obstacleWidth;
    const hitTop = bird.y - bird.radius < obs.topHeight;
    const hitBottom = bird.y + bird.radius > obs.topHeight + gapHeight;

    if (inHorizontalRange && (hitTop || hitBottom)) {
      gameOver();
    }

    if (!obs.passed && obs.x + obstacleWidth < bird.x) {
      obs.passed = true;
      score += 10;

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
  finalScore.textContent = `Score: ${score}`;
  gameOverOverlay.classList.remove('hidden');
}

function drawBackground() {
  let skyGradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  skyGradient.addColorStop(0, '#38bdf8');
  skyGradient.addColorStop(1, '#bae6fd');
  ctx.fillStyle = skyGradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  const cloudOffset = (Date.now() / (120 / currentSpeed)) % canvas.width;
  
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
  ctx.font = '800 32px sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeText(`Score: ${score}`, canvas.width / 2, 50);
  ctx.fillText(`Score: ${score}`, canvas.width / 2, 50);
}

function gameLoop() {
  if (!isPlaying) return;
  update();
  draw();
  requestAnimationFrame(gameLoop);
}

runLoadingScreen();