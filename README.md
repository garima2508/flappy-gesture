# <u>Flappy Cloud Flight</u>

An interactive, web-based adaptation of the classic Flappy Bird game featuring dynamic difficulty scaling, session-based high scores, and real-time computer vision gesture controls.

---

## <u>Key Features</u>

* **Dual Control Modes:** Play using traditional mouse/keyboard inputs or switch to hands-free camera tracking.
* **Computer Vision Gesture Tracking:** Powered by Google MediaPipe Hands to track hand positions and finger states via your webcam.
* **Frame-Rate Independence:** Implemented with Delta Time ($\Delta t$) physics so the bird and obstacles move at identical speeds on 60Hz laptop displays and high refresh rate (90Hz/120Hz) mobile devices.
* **Progressive Difficulty:** Obstacle scrolling speed gradually scales upward every 100 points.
* **Audio Integration:** Web Audio API sound effects (flaps, collisions, score milestones) alongside background music support.
* **Session High Scores:** Tracks your top score across consecutive plays, automatically clearing when the session tab is closed.
* **Custom UI Flow:** Animated loading bar, main menu, in-game pause/settings toggles, and tutorial overlays.

---

## <u>Game Modes & Controls</u>

### <u>1. Normal Mode</u>
* **Click Screen / Tap Display:** Flap upward
* **Spacebar:** Flap upward
* **Release:** Fall downward under gravity

### <u>2. Gesture Mode (Webcam)</u>
* **✋ Open Palm (3+ Fingers Extended):** Steer upward smoothly
* **✊ Closed Fist (0 Fingers Extended):** Hover and lock vertical position in place
* **☝️ Single Pointing Finger (Index Extended):** Steer downward smoothly

---

## <u>Project Structure</u>

* `index.html` - Canvas layout, UI screens, modal structures, and MediaPipe CDN imports.
* `style.css` - Responsive card UI, animations, loading bar, and video preview positioning.
* `script.js` - Game engine loop, Delta Time updates, collision detection, and hand landmark classification.
* `uploads/` - Directory for local media assets (e.g., `uploads/bgm.mp3`).

---

## <u>How to Run Locally</u>

1. Clone or download this repository.
2. Open the project folder in **Visual Studio Code**.
3. Install the **Live Server** extension.
4. Right-click `index.html` and choose **"Open with Live Server"** (webcam access requires an HTTP server rather than opening as a local file).
5. Allow webcam permissions when prompted if testing Gesture Mode.
