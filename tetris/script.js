// ======= DOM Elements =======
const deviceSelection = document.getElementById('device-selection');
const desktopBtn = document.getElementById('desktop-btn');
const mobileBtn = document.getElementById('mobile-btn');
const mainMenu = document.getElementById('main-menu');
const instructionsScreen = document.getElementById('instructions-screen');
const gameScreen = document.getElementById('game-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const pauseMenu = document.getElementById('pause-menu');
const startBtn = document.getElementById('start-btn');
const instructionsBtn = document.getElementById('instructions-btn');
const hardcoreBtn = document.getElementById('hardcore-btn');
const backToMenuBtn = document.getElementById('back-to-menu-btn');
const playAgainBtn = document.getElementById('play-again-btn');
const resumeBtn = document.getElementById('resume-btn');
const soundBtn = document.getElementById('sound-btn');
const scoreEl = document.getElementById('score');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const finalScoreEl = document.getElementById('final-score');
const highScoreListEl = document.getElementById('high-score-list');
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const holdCanvas = document.getElementById('hold-canvas');
const holdCtx = holdCanvas.getContext('2d');
const effectsCanvas = document.getElementById('effects-canvas');
const ecx = effectsCanvas.getContext('2d');
const backToMenuPause = document.getElementById('back-menu-from-pause');
const backToMenuGameOver = document.getElementById('menu-btn-gameover');

// Mobile control buttons
const moveLeftBtn = document.getElementById('move-left');
const moveRightBtn = document.getElementById('move-right');
const rotateBtn = document.getElementById('rotate-btn');
const softDropBtn = document.getElementById('soft-drop');
const hardDropBtn = document.getElementById('hard-drop');
const holdBtn = document.getElementById('hold-btn');

// ======= Device Detection =======
let isMobile = false;

// ======= Sounds =======
const sounds = {
    clear: new Audio('https://play.rosebud.ai/assets/Retro%20PowerUP%2023.wav?BEcm'),
    drop: new Audio('https://play.rosebud.ai/assets/Retro%20PickUp%2018.wav?6au5'),
    gameOver: new Audio('https://play.rosebud.ai/assets/Retro%20Descending%20Short%2020.wav?ncTy'),
    combo: new Audio('https://play.rosebud.ai/assets/Retro%20PowerUP%2009.wav?ytok'),
};
const bgMusic = new Audio('background.mp3');
bgMusic.loop = true;
bgMusic.volume = 0.3;
let isMusicOn = true;
let isSoundOn = true;

// ======= Game Constants =======
const COLS = 10;
const ROWS = 20;
let BLOCK_SIZE = 36;
const COLORS = [
    '#000000', // Empty
    '#00F0F0', // I (cyan)
    '#F0F000', // O (yellow)
    '#A000F0', // T (purple)
    '#00F000', // S (green)
    '#F00000', // Z (red)
    '#0000F0', // J (blue)
    '#F0A000', // L (orange)
];
const SHAPES = [
    [], // Empty
    [[1, 1, 1, 1]], // I
    [[1, 1], [1, 1]], // O
    [[0, 1, 0], [1, 1, 1]], // T
    [[0, 1, 1], [1, 1, 0]], // S
    [[1, 1, 0], [0, 1, 1]], // Z
    [[1, 0, 0], [1, 1, 1]], // J
    [[0, 0, 1], [1, 1, 1]], // L
];

// ======= Meteor Speed Settings =======
let dropInterval = 1000;
let lastTime = 0;

// ======= Game State =======
let board, score, lines, level, isPaused = false, isGameOver = false, isHardcore = false;
let player = { pos: { x: 0, y: 0 }, matrix: null, shapeIndex: 0, lastAction: '' };
let nextTetromino, holdTetromino = null, canHold = true;
let dropCounter = 0, comboCounter = 0;

// ======= Utility Functions =======
function playSound(sound) {
    if (isSoundOn && sounds[sound]) {
        sounds[sound].currentTime = 0;
        sounds[sound].play().catch(() => {});
    }
}
function showScreen(screen) {
    document.querySelectorAll('.screen').forEach(s => {
        if (s !== screen) {
            s.classList.remove('active');
            setTimeout(() => { s.style.display = 'none'; }, 500);
        }
    });
    screen.style.display = 'flex';
    setTimeout(() => { screen.classList.add('active'); }, 10);
    if (isMusicOn) bgMusic.play().catch(() => {});
    resizeGameCanvas();
}
function updateUI() {
    scoreEl.textContent = score;
    linesEl.textContent = lines;
    levelEl.textContent = level;
}
function displayHighScores() {
    const highScores = JSON.parse(localStorage.getItem('tetrisHighScores')) || [];
    highScoreListEl.innerHTML = highScores.map(s => `<li>${s}</li>`).join('');
    const hsg = document.getElementById('high-score-list-gameover');
    if (hsg) hsg.innerHTML = highScores.map(s => `<li>${s}</li>`).join('');
}
function updateHighScores() {
    const hs = JSON.parse(localStorage.getItem('tetrisHighScores')) || [];
    hs.push(score);
    hs.sort((a, b) => b - a);
    hs.splice(5);
    localStorage.setItem('tetrisHighScores', JSON.stringify(hs));
    displayHighScores();
}
function createBoard() {
    const board = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    if (isHardcore) {
        for (let y = ROWS - 1; y >= ROWS / 2; y--) {
            for (let x = 0; x < COLS; x++) {
                if (Math.random() > 0.65) board[y][x] = Math.floor(Math.random() * (COLORS.length - 1)) + 1;
            }
        }
    }
    return board;
}
function isValidMove(matrix, posY, posX) {
    for (let y = 0; y < matrix.length; y++) {
        for (let x = 0; x < matrix[y].length; x++) {
            if (matrix[y][x] !== 0) {
                const boardY = y + posY;
                const boardX = x + posX;
                if (boardY >= ROWS || boardY < 0 || boardX >= COLS || boardX < 0 || (board[boardY] && board[boardY][boardX] !== 0)) {
                    return false;
                }
            }
        }
    }
    return true;
}
function rotateMatrix(matrix) {
    const rows = matrix.length;
    const cols = matrix[0].length;
    const result = Array.from({ length: cols }, () => Array(rows));
    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
            result[x][rows - 1 - y] = matrix[y][x];
        }
    }
    return result;
}
function collide(board, player) {
    const m = player.matrix, o = player.pos;
    for (let y = 0; y < m.length; y++) {
        for (let x = 0; x < m[y].length; x++) {
            if (m[y][x] !== 0) {
                const boardY = y + o.y, boardX = x + o.x;
                if (boardY >= ROWS || boardY < 0 || boardX >= COLS || boardX < 0 || (board[boardY] && board[boardY][boardX] !== 0)) {
                    return true;
                }
            }
        }
    }
    return false;
}
function merge(board, player) {
    player.matrix.forEach((r, y) => r.forEach((v, x) => {
        if (v !== 0) board[y + player.pos.y][x + player.pos.x] = player.shapeIndex;
    }));
}
function isTSpin() {
    if (player.shapeIndex !== 3) return false;
    const o = player.pos;
    const cornersFilled = [
        (board[o.y][o.x] !== 0),
        (board[o.y][o.x + 2] !== 0),
        (board[o.y + 2][o.x] !== 0),
        (board[o.y + 2][o.x + 2] !== 0)
    ].filter(Boolean).length;
    return cornersFilled >= 3;
}

// ======= Game Logic =======
function playerReset() {
    if (!nextTetromino) nextTetromino = Math.floor(Math.random() * (SHAPES.length - 1)) + 1;
    player.shapeIndex = nextTetromino;
    player.matrix = SHAPES[player.shapeIndex].map(row => [...row]);
    player.pos.y = 0;
    player.pos.x = Math.floor(COLS / 2) - Math.floor(player.matrix[0].length / 2);
    nextTetromino = Math.floor(Math.random() * (SHAPES.length - 1)) + 1;
    canHold = true;
    player.lastAction = '';
    if (collide(board, player)) {
        isGameOver = true;
        showScreen(gameOverScreen);
        finalScoreEl.textContent = score;
        playSound('gameOver');
        updateHighScores();
    }
}
function playerHold() {
    if (!canHold) return;
    playSound('drop');
    if (!holdTetromino) {
        holdTetromino = player.shapeIndex;
        playerReset();
    } else {
        const temp = player.shapeIndex;
        player.shapeIndex = holdTetromino;
        player.matrix = SHAPES[player.shapeIndex].map(r => [...r]);
        holdTetromino = temp;
        player.pos.y = 0;
        player.pos.x = Math.floor(COLS / 2) - Math.floor(player.matrix[0].length / 2);
    }
    canHold = false;
}
function playerDrop() {
    player.pos.y++;
    if (collide(board, player)) {
        player.pos.y--;
        merge(board, player);
        playSound('drop');
        sweep();
        playerReset();
        updateUI();
    }
    dropCounter = 0;
    player.lastAction = 'drop';
}
function playerHardDrop() {
    while (!collide(board, player)) player.pos.y++;
    player.pos.y--;
    merge(board, player);
    playSound('drop');
    sweep();
    playerReset();
    updateUI();
    dropCounter = 0;
    player.lastAction = 'hardDrop';
}
function playerMove(o) {
    player.pos.x += o;
    if (collide(board, player)) player.pos.x -= o;
    player.lastAction = 'move';
}
function playerRotate() {
    const oldMatrix = player.matrix;
    const rotated = rotateMatrix(player.matrix);
    const oldX = player.pos.x;
    player.matrix = rotated;
    let offset = 1;
    while (collide(board, player)) {
        player.pos.x += offset;
        offset = -(offset + (offset > 0 ? 1 : -1));
        if (Math.abs(offset) > player.matrix[0].length) {
            player.matrix = oldMatrix;
            player.pos.x = oldX;
            return;
        }
    }
    playSound('rotate');
    player.lastAction = 'rotate';
}
function sweep() {
    let linesCleared = 0;
    outer: for (let y = ROWS - 1; y >= 0; y--) {
        for (let x = 0; x < COLS; x++) if (board[y][x] === 0) continue outer;
        board.splice(y, 1);
        board.unshift(Array(COLS).fill(0));
        linesCleared++;
        y++;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (linesCleared > 0) {
        let isSpin = false;
        if (player.lastAction === 'rotate' && isTSpin()) {
            isSpin = true;
            playSound('tSpin');
            score += linesCleared * 400;
        } else {
            playSound(linesCleared >= 4 ? 'combo' : 'clear');
        }
        comboCounter++;
        const mult = Math.min(comboCounter, 5);
        lines += linesCleared;
        score += linesCleared * 100 * linesCleared * mult;
        if (isSpin) score += 200;
        level = Math.floor(lines / 10) + (isHardcore ? 15 : 1);
        dropInterval = isHardcore ? 300 : Math.max(100, 1000 - level * 50);
    } else comboCounter = 0;
}

// ======= Game Loop =======
function update(time = 0) {
    if (isGameOver || isPaused) return;
    const deltaTime = time - lastTime;
    dropCounter += deltaTime;
    if (dropCounter > dropInterval) {
        playerDrop();
        dropCounter = 0;
    }
    lastTime = time;
    draw();
    requestAnimationFrame(update);
}

// ======= Drawing =======
function drawBlock(ctx, x, y, color) {
    const s = 1;
    const base = color;
    const light = pSBC(0.3, color);
    const dark = pSBC(-0.4, color);
    const border = pSBC(-0.7, color);
    const highlight = pSBC(0.5, color);
    const shadow = pSBC(-0.6, color);
    ctx.clearRect(x, y, s, s);
    ctx.fillStyle = shadow;
    ctx.fillRect(x + 0.2 * s, y + 0.2 * s, 0.76 * s, 0.76 * s);
    ctx.fillStyle = highlight;
    ctx.fillRect(x + 0.05 * s, y + 0.05 * s, 0.76 * s, 0.76 * s);
    ctx.fillStyle = border;
    ctx.fillRect(x, y, s, s);
    ctx.fillStyle = base;
    ctx.fillRect(x + 0.12 * s, y + 0.12 * s, 0.76 * s, 0.76 * s);
    ctx.fillStyle = light;
    ctx.fillRect(x + 0.16 * s, y + 0.13 * s, 0.68 * s, 0.13 * s);
    ctx.fillStyle = dark;
    ctx.fillRect(x + 0.16 * s, y + 0.74 * s, 0.68 * s, 0.10 * s);
}
function drawNext() {
    nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
    const shape = SHAPES[nextTetromino];
    const color = COLORS[nextTetromino];
    const offsetX = Math.floor((5 - shape[0].length) / 2);
    const offsetY = Math.floor((5 - shape.length) / 2);
    shape.forEach((row, y) => row.forEach((v, x) => {
        if (v !== 0) drawBlock(nextCtx, x + offsetX, y + offsetY, color);
    }));
}
function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    let sy = player.pos.y;
    while (!collide(board, { pos: { x: player.pos.x, y: sy }, matrix: player.matrix })) sy++;
    sy--;
    player.matrix.forEach((row, y) => row.forEach((v, x) => {
        if (v !== 0) {
            ctx.fillStyle = 'rgba(255,255,255,0.2)';
            ctx.fillRect(x + player.pos.x, y + sy, 1, 1);
        }
    }));
    board.forEach((row, y) => row.forEach((v, x) => {
        if (v > 0) drawBlock(ctx, x, y, COLORS[v]);
    }));
    player.matrix.forEach((row, y) => row.forEach((v, x) => {
        if (v !== 0) drawBlock(ctx, x + player.pos.x, y + player.pos.y, COLORS[player.shapeIndex]);
    }));
    drawNext();
    holdCtx.clearRect(0, 0, holdCanvas.width, holdCanvas.height);
    if (holdTetromino) {
        const shape = SHAPES[holdTetromino];
        const color = COLORS[holdTetromino];
        const offsetX = Math.floor((5 - shape[0].length) / 2);
        const offsetY = Math.floor((5 - shape.length) / 2);
        shape.forEach((row, y) => row.forEach((v, x) => {
            if (v !== 0) drawBlock(holdCtx, x + offsetX, y + offsetY, color);
        }));
    }
}

// ======= Sparkles =======
const sparkles = [];
function createSparkle() {
    sparkles.push({
        x: Math.random() * effectsCanvas.width,
        y: Math.random() * effectsCanvas.height,
        alpha: Math.random() * 0.7 + 0.7,
        delta: (Math.random() * 0.07) + 0.03,
        size: Math.random() * 2.8 + 1.8
    });
    if (sparkles.length > 220) sparkles.shift();
}
function drawSparkles() {
    for (let s of sparkles) {
        s.alpha += s.delta;
        if (s.alpha <= 0.4 || s.alpha >= 1) s.delta = -s.delta;
        ecx.save();
        ecx.globalAlpha = s.alpha;
        let grad = ecx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.size * 7);
        grad.addColorStop(0, "#fff");
        grad.addColorStop(0.2, "#fff");
        grad.addColorStop(0.5, "#00f2ff");
        grad.addColorStop(0.8, "#ff00c1");
        grad.addColorStop(1, "#fff0");
        ecx.fillStyle = grad;
        ecx.beginPath();
        ecx.arc(s.x, s.y, s.size * 4, 0, Math.PI * 2);
        ecx.shadowColor = "#00f2ff";
        ecx.shadowBlur = 32;
        ecx.fill();
        ecx.restore();
    }
}

// ======= Bullets/Meteors =======
const bullets = [];
const bulletImages = [
    new Image(),
    new Image(),
    new Image()
];
bulletImages[0].src = 'star1.png';
bulletImages[1].src = 'star2.png';
bulletImages[2].src = 'star3.png';
const BULLET_SIZE = 12;
function spawnBullet() {
    let x, y;
    const edge = Math.floor(Math.random() * 4);
    switch (edge) {
        case 0: x = 0; y = Math.random() * effectsCanvas.height; break;
        case 1: x = effectsCanvas.width; y = Math.random() * effectsCanvas.height; break;
        case 2: x = Math.random() * effectsCanvas.width; y = 0; break;
        case 3: x = Math.random() * effectsCanvas.width; y = effectsCanvas.height; break;
    }
    const angle = Math.random() * 2 * Math.PI;
    const speed = (Math.random() * 12 + 18);
    const img = bulletImages[Math.floor(Math.random() * bulletImages.length)];
    bullets.push({
        x, y,
        dx: Math.cos(angle) * speed,
        dy: Math.sin(angle) * speed,
        trail: [],
        img
    });
}
setInterval(spawnBullet, 80);
function updateBullets() {
    for (let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.x += b.dx;
        b.y += b.dy;
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 8) b.trail.shift();
        if (b.x < -50 || b.x > effectsCanvas.width + 50 || b.y < -50 || b.y > effectsCanvas.height + 50) {
            bullets.splice(i, 1);
        }
    }
}
function drawBullets() {
    bullets.forEach(b => {
        for (let i = 1; i < b.trail.length; i++) {
            const t1 = b.trail[i - 1];
            const t2 = b.trail[i];
            ecx.save();
            ecx.strokeStyle = "rgba(0,242,255," + (0.45 + 0.45 * i / b.trail.length) + ")";
            ecx.lineWidth = 4 + (4 * i / b.trail.length);
            ecx.shadowColor = "#00f2ff";
            ecx.shadowBlur = 24;
            ecx.beginPath();
            ecx.moveTo(t1.x, t1.y);
            ecx.lineTo(t2.x, t2.y);
            ecx.stroke();
            ecx.restore();
        }
        ecx.save();
        ecx.shadowColor = "#fff";
        ecx.shadowBlur = 36;
        ecx.globalAlpha = 1;
        ecx.drawImage(b.img, b.x - BULLET_SIZE * 1.2, b.y - BULLET_SIZE * 1.2, BULLET_SIZE * 2.4, BULLET_SIZE * 2.4);
        ecx.restore();
    });
}

// ======= Meteor Spiral =======
const meteorImages = [];
for (let i = 1; i <= 10; i++) {
    const img = new Image();
    img.src = `meteor${i}.png`;
    meteorImages.push(img);
}
let meteorSpiral = [];
function spawnMeteorSpiral() {
    for (let i = 0; i < meteorImages.length; i++) {
        meteorSpiral.push({
            img: meteorImages[i],
            angle: Math.random() * 2 * Math.PI,
            radius: Math.random() * 400 + 200,
            speed: 2 + Math.random() * 2,
            alpha: 1
        });
    }
}
setInterval(spawnMeteorSpiral, 4000);
function updateMeteorSpiral() {
    for (let m of meteorSpiral) {
        m.radius -= m.speed;
        m.angle += 0.04 + Math.random() * 0.02;
        if (m.radius < 60) m.alpha -= 0.04;
    }
    meteorSpiral = meteorSpiral.filter(m => m.alpha > 0);
}
function drawMeteorSpiral() {
    const cx = effectsCanvas.width / 2;
    const cy = effectsCanvas.height / 2;
    for (let m of meteorSpiral) {
        const x = cx + Math.cos(m.angle) * m.radius;
        const y = cy + Math.sin(m.angle) * m.radius;
        ecx.save();
        ecx.globalAlpha = m.alpha;
        ecx.shadowColor = "#fffa";
        ecx.shadowBlur = 24;
        ecx.translate(x, y);
        ecx.rotate(m.angle);
        ecx.drawImage(m.img, -24, -24, 48, 48);
        ecx.restore();
    }
    if (meteorSpiral.some(m => m.radius < 80)) {
        ecx.save();
        ecx.globalAlpha = 0.7;
        let grad = ecx.createRadialGradient(cx, cy, 0, cx, cy, 80);
        grad.addColorStop(0, "#fff");
        grad.addColorStop(0.5, "#ff0");
        grad.addColorStop(1, "#fff0");
        ecx.fillStyle = grad;
        ecx.beginPath();
        ecx.arc(cx, cy, 80, 0, Math.PI * 2);
        ecx.fill();
        ecx.restore();
    }
}

// ======= Cross Stars =======
const crossStars = [];
function spawnCrossStar() {
    crossStars.push({
        x: Math.random() * effectsCanvas.width,
        y: Math.random() * effectsCanvas.height,
        size: Math.random() * 18 + 12,
        alpha: Math.random() * 0.5 + 0.7,
        delta: (Math.random() * 0.05) + 0.02,
        color: Math.random() > 0.5 ? "#fff" : "#00ffe7"
    });
    if (crossStars.length > 140) crossStars.shift();
}
setInterval(spawnCrossStar, 80);
function drawCrossStars() {
    for (let s of crossStars) {
        s.alpha += s.delta;
        if (s.alpha <= 0.6 || s.alpha >= 1) s.delta = -s.delta;
        ecx.save();
        ecx.globalAlpha = s.alpha;
        ecx.shadowColor = s.color;
        ecx.shadowBlur = 32;
        ecx.strokeStyle = s.color;
        ecx.lineWidth = 3;
        ecx.beginPath();
        ecx.moveTo(s.x - s.size / 2, s.y);
        ecx.lineTo(s.x + s.size / 2, s.y);
        ecx.moveTo(s.x, s.y - s.size / 2);
        ecx.lineTo(s.x, s.y + s.size / 2);
        ecx.stroke();
        ecx.restore();
    }
}
function effectsLoop() {
    ecx.clearRect(0, 0, effectsCanvas.width, effectsCanvas.height);
    drawSparkles();
    drawCrossStars();
    updateBullets();
    drawBullets();
    updateMeteorSpiral();
    drawMeteorSpiral();
    requestAnimationFrame(effectsLoop);
}
effectsLoop();

// ======= Resize =======
function resizeEffectsCanvas() {
    effectsCanvas.width = window.innerWidth;
    effectsCanvas.height = window.innerHeight;
}
function resizeGameCanvas() {
    let width, height;
    if (isMobile) {
        width = Math.min(window.innerWidth * 0.95, 360);
        height = width / 10 * 20;
    } else {
        width = Math.min(window.innerWidth * 0.45, 360);
        height = width / 10 * 20;
    }
    canvas.width = width;
    canvas.height = height;
    BLOCK_SIZE = canvas.width / COLS;
    nextCanvas.width = 5 * BLOCK_SIZE;
    nextCanvas.height = 5 * BLOCK_SIZE;
    holdCanvas.width = 5 * BLOCK_SIZE;
    holdCanvas.height = 5 * BLOCK_SIZE;
    ctx.setTransform(BLOCK_SIZE, 0, 0, BLOCK_SIZE, 0, 0);
    nextCtx.setTransform(BLOCK_SIZE, 0, 0, BLOCK_SIZE, 0, 0);
    holdCtx.setTransform(BLOCK_SIZE, 0, 0, BLOCK_SIZE, 0, 0);
}
window.addEventListener('resize', () => {
    resizeEffectsCanvas();
    resizeGameCanvas();
    sparkles.length = 0;
    meteorSpiral.length = 0;
});

// ======= Controls =======
let mobileControlsInitialized = false;
function setupMobileControls() {
    if (!isMobile) {
        document.getElementById('mobile-controls').style.display = 'none';
        return;
    }
    document.getElementById('mobile-controls').style.display = 'flex';
    resizeGameCanvas();
    if (mobileControlsInitialized) return;
    moveLeftBtn.addEventListener('click', () => {
        if (!isGameOver && !isPaused) playerMove(-1);
    });
    moveRightBtn.addEventListener('click', () => {
        if (!isGameOver && !isPaused) playerMove(1);
    });
    rotateBtn.addEventListener('click', () => {
        if (!isGameOver && !isPaused) playerRotate();
    });
    softDropBtn.addEventListener('click', () => {
        if (!isGameOver && !isPaused) playerDrop();
    });
    hardDropBtn.addEventListener('click', () => {
        if (!isGameOver && !isPaused) playerHardDrop();
    });
    holdBtn.addEventListener('click', () => {
        if (!isGameOver && !isPaused) playerHold();
    });
    mobileControlsInitialized = true;
}
document.addEventListener('keydown', e => {
    if (isMobile || isGameOver || isPaused) return;
    if (e.key === 'ArrowLeft') playerMove(-1);
    else if (e.key === 'ArrowRight') playerMove(1);
    else if (e.key === 'ArrowUp') playerRotate();
    else if (e.key === 'ArrowDown') playerDrop();
    else if (e.key === ' ') playerHardDrop();
    else if (e.key === 'Escape') togglePause();
    else if (e.key === 'r' || e.key === 'R') playerHold();
});

// ======= Pause =======
function togglePause() {
    isPaused = !isPaused;
    if (isPaused) {
        showScreen(pauseMenu);
    } else {
        showScreen(gameScreen);
        if (isMusicOn) bgMusic.play().catch(() => {});
        update();
    }
}

// ======= Localization =======
const translations = {
    en: {
        start: "Start Game",
        instructions: "Instructions",
        hardcore: "Hardcore Mode",
        backToMenu: "Back to Menu",
        playAgain: "Play Again",
        resume: "Resume",
        sound: "Sound",
        music: "Music",
        score: "Score",
        lines: "Lines",
        level: "Level",
        highScores: "High Scores",
        gameOver: "Game Over",
        pauseMenu: "Pause Menu",
        hold: "Hold",
        next: "Next",
    },
    ru: {
        start: "Начать игру",
        instructions: "Инструкция",
        hardcore: "Хардкор",
        backToMenu: "В меню",
        playAgain: "Сыграть ещё",
        resume: "Продолжить",
        sound: "Звук",
        music: "Музыка",
        score: "Очки",
        lines: "Линии",
        level: "Уровень",
        highScores: "Рекорды",
        gameOver: "Конец игры",
        pauseMenu: "Меню паузы",
        hold: "Держать",
        next: "Следующий",
    }
};
let lang = 'en';
if (navigator.language.startsWith('ru') || navigator.language.startsWith('be') || navigator.language.startsWith('uk')) {
    lang = 'ru';
}
function t(key) {
    return translations[lang][key] || key;
}
function localizeUI() {
    if (startBtn) startBtn.textContent = t('start');
    if (instructionsBtn) instructionsBtn.textContent = t('instructions');
    if (hardcoreBtn) hardcoreBtn.textContent = t('hardcore');
    if (backToMenuBtn) backToMenuBtn.textContent = t('backToMenu');
    if (playAgainBtn) playAgainBtn.textContent = t('playAgain');
    if (resumeBtn) resumeBtn.textContent = t('resume');
    if (soundBtn) soundBtn.textContent = `${t('sound')}: ${isSoundOn ? (lang === 'ru' ? 'Вкл' : 'On') : (lang === 'ru' ? 'Выкл' : 'Off')} / ${t('music')}: ${isMusicOn ? (lang === 'ru' ? 'Вкл' : 'On') : (lang === 'ru' ? 'Выкл' : 'Off')}`;
    const scoreLabel = document.getElementById('score-label');
    if (scoreLabel) scoreLabel.textContent = t('score');
    const linesLabel = document.getElementById('lines-label');
    if (linesLabel) linesLabel.textContent = t('lines');
    const levelLabel = document.getElementById('level-label');
    if (levelLabel) levelLabel.textContent = t('level');
    const highScoreTitle = document.getElementById('high-score-title');
    if (highScoreTitle) highScoreTitle.textContent = t('highScores');
    const gameOverTitle = document.getElementById('game-over-title');
    if (gameOverTitle) gameOverTitle.textContent = t('gameOver');
    const pauseMenuTitle = document.getElementById('pause-menu-title');
    if (pauseMenuTitle) pauseMenuTitle.textContent = t('pauseMenu');
    const holdTitle = document.getElementById('hold-title');
    if (holdTitle) holdTitle.textContent = t('hold');
    const nextTitle = document.getElementById('next-title');
    if (nextTitle) nextTitle.textContent = t('next');
    displayHighScores();
}

// ======= Color Utility =======
function pSBC(p, c0) {
    let r = parseInt(c0.slice(1, 3), 16),
        g = parseInt(c0.slice(3, 5), 16),
        b = parseInt(c0.slice(5, 7), 16);
    if (p < 0) {
        p = 1 + p;
        r = Math.floor(r * p);
        g = Math.floor(g * p);
        b = Math.floor(b * p);
    } else {
        r = Math.floor((255 - r) * p + r);
        g = Math.floor((255 - g) * p + g);
        b = Math.floor((255 - b) * p + b);
    }
    return `rgb(${r},${g},${b})`;
}

// ======= Event Listeners =======
soundBtn.addEventListener('click', () => {
    isSoundOn = !isSoundOn;
    isMusicOn = !isMusicOn;
    soundBtn.textContent = `${t('sound')}: ${isSoundOn ? (lang === 'ru' ? 'Вкл' : 'On') : (lang === 'ru' ? 'Выкл' : 'Off')} / ${t('music')}: ${isMusicOn ? (lang === 'ru' ? 'Вкл' : 'On') : (lang === 'ru' ? 'Выкл' : 'Off')}`;
    if (isMusicOn) {
        bgMusic.play().catch(() => {});
    } else {
        bgMusic.pause();
    }
});
document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        if (isMusicOn) bgMusic.pause();
    } else {
        if (isMusicOn) bgMusic.play().catch(() => {});
    }
});
desktopBtn.addEventListener('click', () => {
    isMobile = false;
    showScreen(mainMenu);
    setupMobileControls();
});
mobileBtn.addEventListener('click', () => {
    isMobile = true;
    showScreen(mainMenu);
    setupMobileControls();
});
startBtn.addEventListener('click', () => {
    showScreen(gameScreen);
    isHardcore = false;
    startGame();
});
hardcoreBtn.addEventListener('click', () => {
    showScreen(gameScreen);
    isHardcore = true;
    startGame();
});
instructionsBtn.addEventListener('click', () => {
    showScreen(instructionsScreen);
});
backToMenuBtn.addEventListener('click', () => {
    showScreen(mainMenu);
});
playAgainBtn.addEventListener('click', () => {
    showScreen(gameScreen);
    startGame();
});
resumeBtn.addEventListener('click', () => {
    togglePause();
});
if (backToMenuPause) {
    backToMenuPause.addEventListener('click', () => {
        showScreen(mainMenu);
        isPaused = false;
        if (isMusicOn) bgMusic.play().catch(() => {});
    });
}
if (backToMenuGameOver) {
    backToMenuGameOver.addEventListener('click', () => {
        showScreen(mainMenu);
        isGameOver = false;
        if (isMusicOn) bgMusic.play().catch(() => {});
    });
}

// ======= Game Initialization =======
function initGame() {
    resizeGameCanvas();
    canvas.width = COLS * BLOCK_SIZE;
    canvas.height = ROWS * BLOCK_SIZE;
    ctx.setTransform(BLOCK_SIZE, 0, 0, BLOCK_SIZE, 0, 0);
    ctx.imageSmoothingEnabled = false;
    nextCanvas.width = 5 * BLOCK_SIZE;
    nextCanvas.height = 5 * BLOCK_SIZE;
    nextCtx.setTransform(BLOCK_SIZE, 0, 0, BLOCK_SIZE, 0, 0);
    nextCtx.imageSmoothingEnabled = false;
    holdCanvas.width = 5 * BLOCK_SIZE;
    holdCanvas.height = 5 * BLOCK_SIZE;
    holdCtx.setTransform(BLOCK_SIZE, 0, 0, BLOCK_SIZE, 0, 0);
    holdCtx.imageSmoothingEnabled = false;
    resizeEffectsCanvas();

    board = createBoard();
    score = 0;
    lines = 0;
    level = isHardcore ? 15 : 1;
    isPaused = false;
    isGameOver = false;
    dropCounter = 0;
    dropInterval = isHardcore ? 300 : 1000;
    holdTetromino = null;
    canHold = true;
    comboCounter = 0;
    updateUI();
    displayHighScores();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
    holdCtx.clearRect(0, 0, holdCanvas.width, holdCanvas.height);
    nextTetromino = Math.floor(Math.random() * (SHAPES.length - 1)) + 1;
    playerReset();
    draw();
}
function startGame() {
    initGame();
    playerReset();
    update();
    if (isMusicOn) {
        bgMusic.play().catch(() => {});
    }
}

// ======= Window Load =======
window.onload = () => {
    localizeUI();
    if (isMusicOn) {
        bgMusic.play().catch(() => {});
    }
    resizeEffectsCanvas();
    showScreen(deviceSelection);
};
