/**
 * Stack Runner 3D - Ultimate Addictive Edition
 * Features: High Scores, Stats, Color Matching, Wobble Physics, Combos, Levels
 */

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// High-DPI Canvas Scaling (Retina/OLED support)
function handleResize() {
    const parent = canvas.parentElement;
    const dpr = window.devicePixelRatio || 1;

    // Set display size (css pixels)
    const width = parent.clientWidth;
    const height = parent.clientHeight;

    canvas.style.width = width + "px";
    canvas.style.height = height + "px";

    // Set actual size in memory (scaled to account for extra pixel density)
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);

    // Normalize coordinate system to use css pixels
    ctx.scale(dpr, dpr);
}

window.addEventListener('resize', handleResize);
// Call once on init
handleResize();

// ==========================================
// UI ELEMENTS (with null safety)
// ==========================================
const UI = {
    stack: document.getElementById('stack-count'),
    score: document.getElementById('score-display'),
    combo: document.getElementById('combo-display'),
    level: document.getElementById('level-display'),
    menuMain: document.getElementById('main-menu'),
    menuGameOver: document.getElementById('game-over'),
    menuWin: document.getElementById('win-screen'),
    finalScore: document.getElementById('final-score'),
    bestScore: document.getElementById('best-score'),
    newRecord: document.getElementById('new-record'),
    statsDistance: document.getElementById('stats-distance'),
    statsBoxes: document.getElementById('stats-boxes'),
    statsTime: document.getElementById('stats-time'),
    menuBestScore: document.getElementById('menu-best-score'),
    continueBtn: document.getElementById('continue-btn')
};

// ==========================================
// CONFIGURATION
// ==========================================
const CONFIG = {
    fov: 400,
    cameraHeight: 250,
    cameraDist: 350,
    segmentLength: 100,
    roadWidth: 2000,

    // Colors for boxes (4 types)
    boxColors: [
        { name: 'gold', main: '#f1c40f', dark: '#d4ac0d', glow: 'rgba(241,196,15,0.5)' },
        { name: 'blue', main: '#3498db', dark: '#2980b9', glow: 'rgba(52,152,219,0.5)' },
        { name: 'purple', main: '#9b59b6', dark: '#8e44ad', glow: 'rgba(155,89,182,0.5)' },
        { name: 'green', main: '#2ecc71', dark: '#27ae60', glow: 'rgba(46,204,113,0.5)' }
    ],

    obstacleColor: { main: '#e74c3c', dark: '#c0392b' },
    playerColor: { main: '#1abc9c', dark: '#16a085' },

    // Physics (Very forgiving for casual players)
    wobbleDamping: 0.96,
    wobbleSpring: 0.08,
    wobbleMax: 0.9,
    wobbleDropThreshold: 0.75,
    moveWobbleForce: 0.03,

    // Gameplay (Balanced for fun)
    mismatchPenalty: 1,
    gateWrongPenalty: 0.25,
    comboMax: 10,
    levelLength: 4500,
    maxLevels: 20,
    baseSpeed: 8,
    speedIncrement: 1,
    gracePeriod: 800  // Distance without obstacles at level start
};

// ==========================================
// HIGH SCORE SYSTEM
// ==========================================
const HighScore = {
    key: 'stackrunner3d_highscore',

    get() {
        try {
            return parseInt(localStorage.getItem(this.key)) || 0;
        } catch (e) { return 0; }
    },

    set(score) {
        try {
            const current = this.get();
            if (score > current) {
                localStorage.setItem(this.key, Math.floor(score).toString());
                return true; // New record!
            }
            return false;
        } catch (e) { return false; }
    }
};

// ==========================================
// AUDIO SYSTEM
// ==========================================
const Audio = {
    ctx: null,
    enabled: true,

    init() {
        if (!this.ctx) {
            try {
                this.ctx = new (window.AudioContext || window.webkitAudioContext)();
            } catch (e) { this.enabled = false; }
        }
    },

    play(type) {
        if (!this.ctx || !this.enabled) return;
        try {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            const now = this.ctx.currentTime;

            switch (type) {
                case 'match':
                    osc.frequency.setValueAtTime(523, now);
                    osc.frequency.setValueAtTime(659, now + 0.05);
                    gain.gain.setValueAtTime(0.12, now);
                    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);
                    osc.type = 'sine';
                    osc.start(now); osc.stop(now + 0.12);
                    break;
                case 'mismatch':
                    osc.frequency.setValueAtTime(180, now);
                    osc.frequency.exponentialRampToValueAtTime(80, now + 0.15);
                    gain.gain.setValueAtTime(0.15, now);
                    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
                    osc.type = 'sawtooth';
                    osc.start(now); osc.stop(now + 0.15);
                    break;
                case 'combo':
                    osc.frequency.setValueAtTime(880, now);
                    osc.frequency.setValueAtTime(1100, now + 0.05);
                    gain.gain.setValueAtTime(0.08, now);
                    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
                    osc.type = 'sine';
                    osc.start(now); osc.stop(now + 0.1);
                    break;
                case 'drop':
                    osc.frequency.setValueAtTime(120, now);
                    osc.frequency.exponentialRampToValueAtTime(40, now + 0.25);
                    gain.gain.setValueAtTime(0.2, now);
                    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
                    osc.type = 'triangle';
                    osc.start(now); osc.stop(now + 0.25);
                    break;
                case 'levelup':
                    osc.frequency.setValueAtTime(440, now);
                    osc.frequency.setValueAtTime(554, now + 0.1);
                    osc.frequency.setValueAtTime(659, now + 0.2);
                    osc.frequency.setValueAtTime(880, now + 0.3);
                    gain.gain.setValueAtTime(0.15, now);
                    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.5);
                    osc.type = 'sine';
                    osc.start(now); osc.stop(now + 0.5);
                    break;
                case 'newrecord':
                    // Celebratory jingle
                    for (let i = 0; i < 4; i++) {
                        const o = this.ctx.createOscillator();
                        const g = this.ctx.createGain();
                        o.connect(g); g.connect(this.ctx.destination);
                        o.frequency.setValueAtTime([523, 659, 784, 1047][i], now + i * 0.15);
                        g.gain.setValueAtTime(0.1, now + i * 0.15);
                        g.gain.exponentialRampToValueAtTime(0.01, now + i * 0.15 + 0.2);
                        o.type = 'sine';
                        o.start(now + i * 0.15); o.stop(now + i * 0.15 + 0.2);
                    }
                    return; // Skip the default osc
            }
        } catch (e) { }
    }
};

// ==========================================
// PARTICLE SYSTEM
// ==========================================
const Particles = {
    list: [],

    spawn(x, y, color, count = 10, type = 'burst') {
        for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 / count) * i;
            const speed = type === 'burst' ? 8 + Math.random() * 6 : 3 + Math.random() * 3;
            this.list.push({
                x, y,
                vx: Math.cos(angle) * speed + (Math.random() - 0.5) * 2,
                vy: Math.sin(angle) * speed - 3,
                life: 1,
                color,
                size: type === 'burst' ? 5 + Math.random() * 8 : 3 + Math.random() * 4
            });
        }
    },

    update() {
        for (let i = this.list.length - 1; i >= 0; i--) {
            const p = this.list[i];
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.25;
            p.vx *= 0.98;
            p.life -= 0.025;
            p.size *= 0.97;
            if (p.life <= 0) this.list.splice(i, 1);
        }
    },

    draw() {
        for (const p of this.list) {
            ctx.globalAlpha = p.life;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size / 2, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
    },

    clear() { this.list = []; }
};

// ==========================================
// SCREEN SHAKE
// ==========================================
const ScreenShake = {
    amount: 0,
    duration: 0,

    trigger(intensity) {
        this.amount = Math.max(this.amount, intensity);
        this.duration = 12;
    },

    update() {
        if (this.duration > 0) {
            this.duration--;
            this.amount *= 0.8;
        } else {
            this.amount = 0;
        }
    },

    apply() {
        if (this.amount > 0.3) {
            ctx.translate(
                (Math.random() - 0.5) * this.amount,
                (Math.random() - 0.5) * this.amount
            );
        }
    }
};

// ==========================================
// GAME STATE
// ==========================================
let state = {
    running: false,
    paused: false,

    // Movement
    speed: 8,
    zPos: 0,
    playerX: 0,
    targetX: 0,

    // Wobble Physics
    wobbleAngle: 0,
    wobbleVelocity: 0,

    // Stack
    stack: [],

    // Score & Progress
    score: 0,
    combo: 0,
    level: 1,
    levelProgress: 0,
    levelStartZ: 0,

    // Statistics
    stats: {
        boxesCollected: 0,
        distanceTraveled: 0,
        startTime: 0,
        playTime: 0
    },

    // World objects
    objects: [],

    // Input
    keys: { left: false, right: false },

    // Effects
    comboFlash: 0,
    levelUpFlash: 0,
    newRecordFlash: 0,
    isNewRecord: false,

    // Continue system
    canContinue: true,
    continueUsed: false
};

// ==========================================
// CANVAS SETUP
// ==========================================
function resize() {
    canvas.width = canvas.parentElement.clientWidth;
    canvas.height = canvas.parentElement.clientHeight;
}
window.addEventListener('resize', resize);
resize();

// ==========================================
// PROJECTION (3D -> 2D)
// ==========================================
function project(x, y, z) {
    const cameraZ = state.zPos - CONFIG.cameraDist;
    if (z < cameraZ + 20) return null;

    const scale = CONFIG.fov / (z - cameraZ);
    const screenX = canvas.width / 2 + x * scale;
    const screenY = canvas.height / 2 + (-y + CONFIG.cameraHeight) * scale;

    return { x: screenX, y: screenY, scale };
}

// ==========================================
// GAME INITIALIZATION
// ==========================================
function initGame() {
    state.stack = [];
    state.objects = [];
    state.zPos = 0;
    state.playerX = 0;
    state.targetX = 0;
    state.wobbleAngle = 0;
    state.wobbleVelocity = 0;
    state.score = 0;
    state.combo = 0;
    state.level = 1;
    state.levelProgress = 0;
    state.levelStartZ = 0;
    state.speed = CONFIG.baseSpeed;
    state.comboFlash = 0;
    state.levelUpFlash = 0;
    state.newRecordFlash = 0;
    state.isNewRecord = false;
    state.canContinue = true;
    state.continueUsed = false;

    // Reset stats
    state.stats = {
        boxesCollected: 0,
        distanceTraveled: 0,
        startTime: Date.now(),
        playTime: 0
    };

    // Start with just 1 box (Player) as requested
    const startColor = Math.floor(Math.random() * CONFIG.boxColors.length);
    addBox(startColor);

    generateLevel(state.level);
    Particles.clear();
    updateMenuBestScore();
    updateUI();

    // Trigger tutorial if level 1 and just started
    if (state.level === 1 && !localStorage.getItem('tutorial_seen')) {
        showTutorial();
    }
}

function showTutorial() {
    const tutorial = document.getElementById('tutorial-layer');
    if (tutorial) {
        tutorial.classList.remove('hidden');
        // Auto hide after 4 seconds
        setTimeout(() => {
            tutorial.classList.add('hidden');
            localStorage.setItem('tutorial_seen', 'true');
        }, 4500);
    }
}

function generateLevel(level) {
    state.levelStartZ = state.zPos;
    const startZ = state.zPos + 600;
    const endZ = startZ + CONFIG.levelLength;

    // Gentler difficulty scaling
    const obstacleFreq = Math.max(350, 600 - level * 25);
    const boxFreq = Math.max(120, 200 - level * 8);
    const gateFreq = Math.max(500, 1200 - level * 70);

    // Grace period at level start (no obstacles)
    const graceEndZ = startZ + CONFIG.gracePeriod;

    // Generate boxes (start immediately)
    for (let z = startZ; z < endZ; z += boxFreq) {
        const colorIndex = Math.floor(Math.random() * CONFIG.boxColors.length);
        const laneX = (Math.random() - 0.5) * 350;
        state.objects.push({
            type: 'box',
            x: laneX,
            z: z + Math.random() * (boxFreq * 0.5),
            colorIndex,
            active: true,
            floatOffset: Math.random() * Math.PI * 2
        });
    }

    // Generate obstacles (after grace period)
    const obstacleChance = Math.min(0.5, 0.1 + level * 0.04);
    for (let z = graceEndZ; z < endZ; z += obstacleFreq) {
        if (Math.random() < obstacleChance) {
            const laneX = (Math.random() - 0.5) * 280;
            state.objects.push({
                type: 'obstacle',
                x: laneX,
                z: z + Math.random() * 80,
                active: true
            });
        }
    }

    // Generate color gates (from level 3, after grace)
    if (level >= 3) {
        for (let z = graceEndZ + 400; z < endZ - 500; z += gateFreq) {
            if (Math.random() < 0.4) {
                const color1 = Math.floor(Math.random() * CONFIG.boxColors.length);
                let color2 = Math.floor(Math.random() * CONFIG.boxColors.length);
                while (color2 === color1) color2 = Math.floor(Math.random() * CONFIG.boxColors.length);

                state.objects.push({
                    type: 'gate',
                    x: 0,
                    z: z,
                    leftColor: color1,
                    rightColor: color2,
                    active: true
                });
            }
        }
    }

    // Level finish line
    state.objects.push({
        type: 'finish',
        x: 0,
        z: endZ,
        active: true
    });
}

function addBox(colorIndex) {
    state.stack.push({
        colorIndex,
        offsetX: 0,
        offsetY: 0,
        scale: 1
    });
}

function removeBoxes(count) {
    for (let i = 0; i < count && state.stack.length > 0; i++) {
        const removed = state.stack.pop();
        const topY = canvas.height / 2 - 50 - state.stack.length * 30;
        Particles.spawn(canvas.width / 2, topY, CONFIG.boxColors[removed.colorIndex].main, 12);
    }
    Audio.play('drop');
    ScreenShake.trigger(8);

    if (state.stack.length === 0) {
        endGame(false);
    }
}

function getTopColor() {
    if (state.stack.length === 0) return -1;
    return state.stack[state.stack.length - 1].colorIndex;
}

// ==========================================
// PHYSICS UPDATE
// ==========================================
function updatePhysics() {
    if (!state.running || state.paused) return;

    // Update stats
    state.stats.distanceTraveled = state.zPos;
    state.stats.playTime = Date.now() - state.stats.startTime;

    // Move forward
    state.zPos += state.speed;
    state.levelProgress = state.zPos - state.levelStartZ;

    // Horizontal movement with wobble
    const moveSpeed = 7;

    if (state.keys.left) {
        state.targetX -= moveSpeed;
        state.wobbleVelocity -= CONFIG.moveWobbleForce;
    }
    if (state.keys.right) {
        state.targetX += moveSpeed;
        state.wobbleVelocity += CONFIG.moveWobbleForce;
    }

    // Clamp target position
    state.targetX = Math.max(-220, Math.min(220, state.targetX));

    // Smooth player movement
    state.playerX += (state.targetX - state.playerX) * 0.12;

    // Wobble physics (spring-damper system)
    state.wobbleVelocity -= state.wobbleAngle * CONFIG.wobbleSpring;
    state.wobbleVelocity *= CONFIG.wobbleDamping;
    state.wobbleAngle += state.wobbleVelocity;

    // Clamp wobble
    state.wobbleAngle = Math.max(-CONFIG.wobbleMax, Math.min(CONFIG.wobbleMax, state.wobbleAngle));

    // Drop boxes if wobble too extreme (very forgiving)
    if (Math.abs(state.wobbleAngle) > CONFIG.wobbleDropThreshold && state.stack.length > 3) {
        const dropChance = (Math.abs(state.wobbleAngle) - CONFIG.wobbleDropThreshold) /
            (CONFIG.wobbleMax - CONFIG.wobbleDropThreshold);
        if (Math.random() < dropChance * 0.08) {
            removeBoxes(1);
            state.wobbleAngle *= 0.5;
            state.wobbleVelocity *= 0.3;
        }
    }

    // Update stack offsets (snake effect)
    for (let i = 0; i < state.stack.length; i++) {
        const box = state.stack[i];
        const targetOffset = state.wobbleAngle * (i + 1) * 12;
        box.offsetX += (targetOffset - box.offsetX) * 0.15;
    }

    // Collision detection
    checkCollisions();

    // Update effects
    if (state.comboFlash > 0) state.comboFlash -= 0.04;
    if (state.levelUpFlash > 0) state.levelUpFlash -= 0.015;
    if (state.newRecordFlash > 0) state.newRecordFlash -= 0.02;

    Particles.update();
    ScreenShake.update();
}

function checkCollisions() {
    const playerWorldX = state.playerX;
    const playerZ = state.zPos + 200;

    for (const obj of state.objects) {
        if (!obj.active) continue;

        const zDist = Math.abs(obj.z - playerZ);
        if (zDist > 80) continue;

        if (obj.type === 'box') {
            if (Math.abs(obj.x - playerWorldX) < 55 && zDist < 45) {
                obj.active = false;

                const topColor = getTopColor();
                if (topColor === -1 || topColor === obj.colorIndex) {
                    // Match!
                    addBox(obj.colorIndex);
                    state.stats.boxesCollected++;
                    state.score += 100 * (1 + state.combo * 0.5);
                    state.combo = Math.min(CONFIG.comboMax, state.combo + 1);
                    state.comboFlash = 1;
                    Audio.play('match');
                    if (state.combo >= 3) Audio.play('combo');

                    const screenPos = project(obj.x, 30, obj.z);
                    if (screenPos) {
                        Particles.spawn(screenPos.x, screenPos.y, CONFIG.boxColors[obj.colorIndex].main, 10);
                    }
                } else {
                    // Mismatch
                    removeBoxes(CONFIG.mismatchPenalty);
                    state.combo = 0;
                    Audio.play('mismatch');
                }
                updateUI();
            }
        } else if (obj.type === 'obstacle') {
            if (Math.abs(obj.x - playerWorldX) < 45 && zDist < 35) {
                obj.active = false;
                removeBoxes(1);
                state.combo = 0;
                updateUI();
            }
        } else if (obj.type === 'gate') {
            if (zDist < 30) {
                obj.active = false;

                const topColor = getTopColor();
                const passedLeft = playerWorldX < 0;
                const correctSide = (passedLeft && topColor === obj.leftColor) ||
                    (!passedLeft && topColor === obj.rightColor);

                if (correctSide) {
                    addBox(topColor);
                    state.score += 500;
                    Audio.play('match');
                    state.comboFlash = 1;
                } else {
                    const toLose = Math.ceil(state.stack.length * CONFIG.gateWrongPenalty);
                    removeBoxes(toLose);
                    state.combo = 0;
                    Audio.play('mismatch');
                }
                updateUI();
            }
        } else if (obj.type === 'finish') {
            if (zDist < 50) {
                obj.active = false;
                levelUp();
            }
        }
    }
}

// ==========================================
// LEVEL & PROGRESSION
// ==========================================
function levelUp() {
    state.level++;
    state.levelUpFlash = 1;
    state.score += 1000 * state.level;
    Audio.play('levelup');

    // Endless Mode Logic
    // Cap maximum speed to keep it playable but hard
    const maxSpeed = 25;
    state.speed = Math.min(maxSpeed, CONFIG.baseSpeed + state.level * CONFIG.speedIncrement);

    // Generate next level segment
    generateLevel(state.level);
    updateUI();
}

// ==========================================
// RENDERING
// ==========================================
function draw() {
    ctx.save();
    ScreenShake.apply();

    // Sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    skyGrad.addColorStop(0, '#0f0c29');
    skyGrad.addColorStop(0.5, '#302b63');
    skyGrad.addColorStop(1, '#24243e');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Level up flash
    if (state.levelUpFlash > 0) {
        ctx.fillStyle = `rgba(46, 204, 113, ${state.levelUpFlash * 0.25})`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    // Combo flash
    if (state.comboFlash > 0 && state.combo >= 3) {
        const topColor = getTopColor();
        if (topColor >= 0) {
            const comboColor = CONFIG.boxColors[topColor].glow;
            ctx.fillStyle = comboColor.replace('0.5)', `${state.comboFlash * 0.2})`);
            ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
    }

    // New record flash
    if (state.newRecordFlash > 0) {
        ctx.fillStyle = `rgba(241, 196, 15, ${state.newRecordFlash * 0.3})`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    drawRoad();
    drawObjects();
    drawPlayerStack();
    Particles.draw();

    ctx.restore();
}

function drawRoad() {
    const camZ = state.zPos;
    const startSeg = Math.floor(camZ / CONFIG.segmentLength);
    const endSeg = startSeg + 40;

    for (let n = endSeg; n >= startSeg; n--) {
        const z1 = n * CONFIG.segmentLength;
        const z2 = (n + 1) * CONFIG.segmentLength;

        const p1 = project(-CONFIG.roadWidth / 2, 0, z1);
        const p2 = project(CONFIG.roadWidth / 2, 0, z1);
        const p3 = project(CONFIG.roadWidth / 2, 0, z2);
        const p4 = project(-CONFIG.roadWidth / 2, 0, z2);

        if (!p1 || !p3) continue;

        ctx.fillStyle = (n % 2 === 0) ? '#2c3e50' : '#34495e';
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.lineTo(p4.x, p4.y);
        ctx.fill();

        // Lane markers
        const laneP1 = project(-50, 0, z1);
        const laneP2 = project(-50, 0, z2);
        const laneP3 = project(50, 0, z1);
        const laneP4 = project(50, 0, z2);

        if (laneP1 && laneP2 && n % 4 < 2) {
            ctx.fillStyle = 'rgba(255,255,255,0.25)';
            ctx.beginPath();
            ctx.moveTo(laneP1.x - 2, laneP1.y);
            ctx.lineTo(laneP1.x + 2, laneP1.y);
            ctx.lineTo(laneP2.x + 2, laneP2.y);
            ctx.lineTo(laneP2.x - 2, laneP2.y);
            ctx.fill();

            ctx.beginPath();
            ctx.moveTo(laneP3.x - 2, laneP3.y);
            ctx.lineTo(laneP3.x + 2, laneP3.y);
            ctx.lineTo(laneP4.x + 2, laneP4.y);
            ctx.lineTo(laneP4.x - 2, laneP4.y);
            ctx.fill();
        }
    }
}

function drawCube(x, y, z, width, height, color, colorDark) {
    const p = project(x, y, z);
    if (!p || p.scale < 0.01) return;

    const s = p.scale;
    const w = width * s;
    const h = height * s;
    const depth = 8 * s;

    // Front face
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(p.x - w / 2, p.y - h, w, h, Math.max(2, 5 * s));
    ctx.fill();

    // Right side
    ctx.fillStyle = colorDark;
    ctx.beginPath();
    ctx.moveTo(p.x + w / 2, p.y - h);
    ctx.lineTo(p.x + w / 2 + depth, p.y - h - depth);
    ctx.lineTo(p.x + w / 2 + depth, p.y - depth);
    ctx.lineTo(p.x + w / 2, p.y);
    ctx.fill();

    // Top face
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.moveTo(p.x - w / 2, p.y - h);
    ctx.lineTo(p.x + w / 2, p.y - h);
    ctx.lineTo(p.x + w / 2 + depth, p.y - h - depth);
    ctx.lineTo(p.x - w / 2 + depth, p.y - h - depth);
    ctx.fill();
}

function drawObjects() {
    const visible = state.objects.filter(o =>
        o.active && o.z > state.zPos && o.z < state.zPos + 3500
    ).sort((a, b) => b.z - a.z);

    for (const obj of visible) {
        if (obj.type === 'box') {
            const floatY = Math.sin(Date.now() * 0.004 + obj.floatOffset) * 6 + 22;
            const color = CONFIG.boxColors[obj.colorIndex];
            drawCube(obj.x, floatY, obj.z, 42, 42, color.main, color.dark);

            const p = project(obj.x, floatY, obj.z);
            if (p && p.scale > 0.1) {
                ctx.fillStyle = color.glow;
                ctx.beginPath();
                ctx.arc(p.x, p.y - 18 * p.scale, 25 * p.scale, 0, Math.PI * 2);
                ctx.fill();
            }
        } else if (obj.type === 'obstacle') {
            drawCube(obj.x, 0, obj.z, 65, 45, CONFIG.obstacleColor.main, CONFIG.obstacleColor.dark);
        } else if (obj.type === 'gate') {
            const gateWidth = 160;
            const gateHeight = 160;
            const leftColor = CONFIG.boxColors[obj.leftColor];
            const rightColor = CONFIG.boxColors[obj.rightColor];

            drawCube(-gateWidth, 0, obj.z, 35, gateHeight, leftColor.main, leftColor.dark);
            drawCube(gateWidth, 0, obj.z, 35, gateHeight, rightColor.main, rightColor.dark);

            const p = project(0, gateHeight - 15, obj.z);
            if (p) {
                ctx.fillStyle = leftColor.main;
                ctx.fillRect(p.x - 70 * p.scale, p.y, 70 * p.scale, 18 * p.scale);
                ctx.fillStyle = rightColor.main;
                ctx.fillRect(p.x, p.y, 70 * p.scale, 18 * p.scale);
            }
        } else if (obj.type === 'finish') {
            drawCube(-130, 0, obj.z, 25, 220, '#ffffff', '#cccccc');
            drawCube(130, 0, obj.z, 25, 220, '#ffffff', '#cccccc');

            const p = project(0, 190, obj.z);
            if (p) {
                ctx.fillStyle = '#2ecc71';
                ctx.fillRect(p.x - 90 * p.scale, p.y, 180 * p.scale, 25 * p.scale);
                ctx.fillStyle = '#fff';
                ctx.font = `bold ${Math.floor(14 * p.scale)}px Outfit, sans-serif`;
                ctx.textAlign = 'center';
                ctx.fillText('LEVEL ' + state.level, p.x, p.y + 18 * p.scale);
            }
        }
    }
}

function drawPlayerStack() {
    const baseX = state.playerX;
    const baseZ = state.zPos + 200;

    for (let i = 0; i < state.stack.length; i++) {
        const box = state.stack[i];
        const color = CONFIG.boxColors[box.colorIndex];

        const wobbleX = baseX + box.offsetX;
        const stackY = i * 35 + 18;
        const bounce = Math.sin(state.zPos * 0.025 + i * 0.4) * 2.5;

        drawCube(wobbleX, stackY + bounce, baseZ, 48, 35, color.main, color.dark);
    }

    // Wobble danger indicator (very subtle)
    if (Math.abs(state.wobbleAngle) > CONFIG.wobbleDropThreshold * 0.8) {
        const danger = (Math.abs(state.wobbleAngle) - CONFIG.wobbleDropThreshold * 0.8) /
            (CONFIG.wobbleMax - CONFIG.wobbleDropThreshold * 0.8);
        ctx.fillStyle = `rgba(231, 76, 60, ${danger * 0.2})`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
}

// ==========================================
// UI UPDATES
// ==========================================
function updateUI() {
    if (UI.stack) UI.stack.textContent = state.stack.length;
    if (UI.score) UI.score.textContent = Math.floor(state.score);
    if (UI.combo) {
        UI.combo.textContent = state.combo > 0 ? `x${state.combo}` : '';
        UI.combo.style.opacity = state.combo >= 3 ? '1' : '0.5';
    }
    if (UI.level) UI.level.textContent = state.level;
}

function updateMenuBestScore() {
    const best = HighScore.get();
    if (UI.menuBestScore) {
        UI.menuBestScore.textContent = best > 0 ? `Best: ${best}` : '';
    }
}

function updateGameOverStats() {
    const timeSec = Math.floor(state.stats.playTime / 1000);
    const timeStr = `${Math.floor(timeSec / 60)}:${(timeSec % 60).toString().padStart(2, '0')}`;

    if (UI.statsDistance) UI.statsDistance.textContent = Math.floor(state.stats.distanceTraveled / 100);
    if (UI.statsBoxes) UI.statsBoxes.textContent = state.stats.boxesCollected;
    if (UI.statsTime) UI.statsTime.textContent = timeStr;

    const best = HighScore.get();
    if (UI.bestScore) UI.bestScore.textContent = `Best: ${best}`;

    // Show new record indicator
    if (state.isNewRecord && UI.newRecord) {
        UI.newRecord.style.display = 'block';
    } else if (UI.newRecord) {
        UI.newRecord.style.display = 'none';
    }

    // Show continue button if available
    if (UI.continueBtn) {
        UI.continueBtn.style.display = state.canContinue && !state.continueUsed ? 'block' : 'none';
    }
}

// ==========================================
// GAME CONTROL
// ==========================================
function loop() {
    if (state.running) {
        updatePhysics();
    }
    draw();
    requestAnimationFrame(loop);
}

window.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft' || e.key === 'a') state.keys.left = true;
    if (e.key === 'ArrowRight' || e.key === 'd') state.keys.right = true;

    // Escape key to pause
    if (e.key === 'Escape' || e.key === 'p') {
        if (state.running && !state.paused) {
            pauseGame();
        } else if (state.paused) {
            resumeGame();
        }
    }

    if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();

        // If game is paused, resume
        if (state.paused) {
            resumeGame();
            return;
        }

        // If game is running, pause
        if (state.running) {
            pauseGame();
            return;
        }

        // If at a menu, start/restart
        if (UI.menuMain && !UI.menuMain.classList.contains('hidden')) {
            startGame();
        } else if (UI.menuGameOver && !UI.menuGameOver.classList.contains('hidden')) {
            resetGame();
        } else if (UI.menuWin && !UI.menuWin.classList.contains('hidden')) {
            nextLevel();
        }
    }

    Audio.init();
});

// Pause/Resume Functions
function pauseGame() {
    if (!state.running) return;
    state.paused = true;
    const pauseOverlay = document.getElementById('pause-overlay');
    if (pauseOverlay) pauseOverlay.classList.remove('hidden');
}

function resumeGame() {
    state.paused = false;
    const pauseOverlay = document.getElementById('pause-overlay');
    if (pauseOverlay) pauseOverlay.classList.add('hidden');
}

window.pauseGame = pauseGame;
window.resumeGame = resumeGame;

window.addEventListener('keyup', e => {
    if (e.key === 'ArrowLeft' || e.key === 'a') state.keys.left = false;
    if (e.key === 'ArrowRight' || e.key === 'd') state.keys.right = false;
});

// Touch controls - 1:1 Direct Tracking (Subway Surfers style)
// Note: touchActive is already defined at module level if needed, but here we scope it or reuse
// We'll reuse the existing variables if they were global, but since we are replacing the block:
// checks for previous declaration
if (typeof touchActive === 'undefined') {
    var touchActive = false;
    var touchStartX = 0;
    var playerStartX = 0;
} else {
    // Reset them
    touchActive = false;
    touchStartX = 0;
    playerStartX = 0;
}
// Actually, let's just use window-level or clean local ones to avoid redeclaration errors
// The cleanest way in this single-file script is just to assign them without 'let' if they might exist, 
// OR purely use new names, OR wrap in a block.
// Let's just remove the 'let' keyword since we might have defined them before.
touchActive = false;
touchStartX = 0;
playerStartX = 0;

canvas.addEventListener('touchstart', e => {
    e.preventDefault();
    touchActive = true;
    touchStartX = e.touches[0].clientX;
    playerStartX = state.targetX; // Lock current position as baseline
    Audio.init();
}, { passive: false });

canvas.addEventListener('touchmove', e => {
    e.preventDefault();
    if (touchActive) {
        const currentX = e.touches[0].clientX;
        const deltaX = currentX - touchStartX;

        // Sensitivity factor 
        // (1.5 makes it feel responsive on narrow screens without requiring huge swipes)
        const sensitivity = 1.3;

        state.targetX = playerStartX + (deltaX * sensitivity);

        // Add a bit of wobble based on movement speed for "feel"
        if (Math.abs(deltaX) > 5) {
            state.wobbleVelocity += deltaX * 0.002;
        }
    }
}, { passive: false });

canvas.addEventListener('touchend', () => {
    touchActive = false;
}, { passive: false });

canvas.addEventListener('touchcancel', () => {
    touchActive = false;
}, { passive: false });

function startGame() {
    initGame();
    if (UI.menuMain) UI.menuMain.classList.add('hidden');
    if (UI.menuGameOver) UI.menuGameOver.classList.add('hidden');
    if (UI.menuWin) UI.menuWin.classList.add('hidden');
    state.running = true;
}

function resetGame() {
    startGame();
}

function nextLevel() {
    startGame();
}

function continueGame() {
    if (!state.canContinue || state.continueUsed) return;

    state.continueUsed = true;
    state.canContinue = false;

    // Give player some boxes back
    const startColor = Math.floor(Math.random() * CONFIG.boxColors.length);
    for (let i = 0; i < 3; i++) {
        addBox(startColor);
    }

    if (UI.menuGameOver) UI.menuGameOver.classList.add('hidden');
    state.running = true;
    updateUI();
}

function endGame(win) {
    state.running = false;

    // Check for new record
    state.isNewRecord = HighScore.set(state.score);
    if (state.isNewRecord) {
        state.newRecordFlash = 1;
        Audio.play('newrecord');
    }

    if (win) {
        if (UI.menuWin) {
            UI.menuWin.classList.remove('hidden');
            const winScore = document.getElementById('win-score');
            if (winScore) winScore.textContent = `Score: ${Math.floor(state.score)}`;
        }
    } else {
        if (UI.menuGameOver) {
            UI.menuGameOver.classList.remove('hidden');
            if (UI.finalScore) UI.finalScore.textContent = `Score: ${Math.floor(state.score)}`;
            updateGameOverStats();
        }
    }
}

// Global function exposure
window.startGame = startGame;
window.resetGame = resetGame;
window.nextLevel = nextLevel;
window.continueGame = continueGame;

// Shop Modal Functions
function openShop() {
    const shopModal = document.getElementById('shop-modal');
    if (shopModal) shopModal.classList.remove('hidden');
}

function closeShop() {
    const shopModal = document.getElementById('shop-modal');
    if (shopModal) shopModal.classList.add('hidden');
}

window.openShop = openShop;
window.closeShop = closeShop;

// Initialize
initGame();
loop();
