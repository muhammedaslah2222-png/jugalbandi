const socket = io();

// State Variables
let myPlayerName = '';
let myAvatar = '🐵';
let myGameType = 'gobble'; // 'gobble', 'tapwar', or 'chainreaction'
let currentRoomCode = '';
let myPlayerSymbol = null; // 1 = Saffron (P1), 2 = Emerald (P2)
let currentTurnSymbol = null;
let boardState = null;
let playersList = [];
let selectedPieceSize = null; // 1, 2, or 3 for Gobble Duel

// DOM Elements
const lobbyScreen = document.getElementById('lobby-screen');
const waitingScreen = document.getElementById('waiting-screen');
const gameScreen = document.getElementById('game-screen');
const gameOverModal = document.getElementById('game-over-modal');

// Form inputs
const inputPlayerName = document.getElementById('player-name');
const avatarSelector = document.getElementById('avatar-selector');
const gameSelectorGrid = document.querySelector('.game-selector-grid');
const inputRoomCode = document.getElementById('room-code-input');

// Buttons
const btnCreateRoom = document.getElementById('btn-create-room');
const btnJoinRoom = document.getElementById('btn-join-room');
const btnLeaveWaiting = document.getElementById('btn-leave-waiting');
const btnQuitGame = document.getElementById('btn-quit-game');
const btnCopyCode = document.getElementById('btn-copy-code');
const btnRematch = document.getElementById('btn-rematch');
const btnExit = document.getElementById('btn-exit');

// Game Arenas
const gobbleArena = document.getElementById('gobble-arena');
const tapwarArena = document.getElementById('tapwar-arena');
const chainreactionArena = document.getElementById('chainreaction-arena');
const gobbleBoard = document.getElementById('gobble-board');
const chainBoard = document.getElementById('chain-board');
const inventoryShelf = document.getElementById('inventory-shelf');

// Tap War elements
const p1Side = document.getElementById('p1-side');
const p2Side = document.getElementById('p2-side');
const tapwarDivider = document.getElementById('tapwar-divider');
const btnTapwarTrigger = document.getElementById('btn-tapwar-trigger');

// Displays
const displayRoomCode = document.getElementById('room-code-display');
const waitingGameMode = document.getElementById('waiting-game-mode');
const turnMessage = document.getElementById('turn-message');
const gameStatusBanner = document.getElementById('game-status-banner');
const rematchVoteStatus = document.getElementById('rematch-vote-status');
const vsGameTitle = document.getElementById('vs-game-title');

// VS Cards
const p1Card = document.getElementById('p1-card');
const p2Card = document.getElementById('p2-card');

// Chat
const chatMessagesBox = document.getElementById('chat-messages-box');
const chatForm = document.getElementById('chat-form');
const chatInput = document.getElementById('chat-input');
const greetingsBar = document.getElementById('greetings-bar');

// Modal Elements
const modalResultEmoji = document.getElementById('modal-result-emoji');
const modalTitle = document.getElementById('modal-title');
const modalDescription = document.getElementById('modal-description');

// ----------------------------------------------------
// 1. Web Audio API Sound Synthesizer
// ----------------------------------------------------
let audioCtx = null;

function initAudio() {
  if (audioCtx) return;
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
}

function unlockAudio() {
  initAudio();
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
}
document.addEventListener('click', unlockAudio, { once: true });
document.addEventListener('touchstart', unlockAudio, { once: true });

const sound = {
  click: () => {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(500, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(150, audioCtx.currentTime + 0.08);
    
    gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
    gain.gain.linearRampToValueAtTime(0.01, audioCtx.currentTime + 0.08);
    
    osc.start();
    osc.stop(audioCtx.currentTime + 0.08);
  },
  
  gobblePlace: () => {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(350, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(100, audioCtx.currentTime + 0.15);
    
    gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
    gain.gain.linearRampToValueAtTime(0.01, audioCtx.currentTime + 0.15);
    
    osc.start();
    osc.stop(audioCtx.currentTime + 0.15);
  },

  gobbleEat: () => {
    if (!audioCtx) return;
    // Chomp sound: ascending slide then quick drop
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(150, audioCtx.currentTime);
    osc.frequency.linearRampToValueAtTime(500, audioCtx.currentTime + 0.1);
    osc.frequency.exponentialRampToValueAtTime(80, audioCtx.currentTime + 0.22);
    
    gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.22);
    
    osc.start();
    osc.stop(audioCtx.currentTime + 0.22);
  },

  tapwarClick: () => {
    if (!audioCtx) return;
    // Tight drum hit
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(200, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(50, audioCtx.currentTime + 0.05);
    
    gain.gain.setValueAtTime(0.25, audioCtx.currentTime);
    gain.gain.linearRampToValueAtTime(0.01, audioCtx.currentTime + 0.05);
    
    osc.start();
    osc.stop(audioCtx.currentTime + 0.05);
  },

  chainPlace: () => {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(450, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(150, audioCtx.currentTime + 0.1);
    
    gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
    gain.gain.linearRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
    
    osc.start();
    osc.stop(audioCtx.currentTime + 0.1);
  },

  chainExplode: () => {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(40, audioCtx.currentTime + 0.35);
    
    gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
    gain.gain.linearRampToValueAtTime(0.01, audioCtx.currentTime + 0.35);
    
    osc.start();
    osc.stop(audioCtx.currentTime + 0.35);
  },

  win: () => {
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const playNote = (freq, start, duration) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.15, start);
      gain.gain.exponentialRampToValueAtTime(0.01, start + duration);
      osc.start(start);
      osc.stop(start + duration);
    };

    playNote(261.63, now, 0.15); // C4
    playNote(329.63, now + 0.12, 0.15); // E4
    playNote(392.00, now + 0.24, 0.15); // G4
    playNote(523.25, now + 0.36, 0.4); // C5
  },

  lose: () => {
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const playNote = (freq, start, duration) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.1, start);
      gain.gain.exponentialRampToValueAtTime(0.01, start + duration);
      osc.start(start);
      osc.stop(start + duration);
    };

    playNote(293.66, now, 0.2); // D4
    playNote(277.18, now + 0.18, 0.2); // C#4
    playNote(261.63, now + 0.36, 0.5); // C4
  },

  reaction: () => {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(850, audioCtx.currentTime + 0.15);
    
    gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gain.gain.linearRampToValueAtTime(0.01, audioCtx.currentTime + 0.15);
    
    osc.start();
    osc.stop(audioCtx.currentTime + 0.15);
  }
};

// ----------------------------------------------------
// 2. High-Performance Canvas Emoji Particle Engine
// ----------------------------------------------------
const canvas = document.getElementById('effects-canvas');
const ctx = canvas.getContext('2d');
let particles = [];

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

class EmojiParticle {
  constructor(emoji, x, y) {
    this.emoji = emoji;
    this.x = x;
    this.y = y;
    this.vx = (Math.random() - 0.5) * 6;
    this.vy = -Math.random() * 8 - 4;
    this.alpha = 1.0;
    this.scale = Math.random() * 0.6 + 0.8;
    this.rotation = (Math.random() - 0.5) * 0.4;
    this.rotSpeed = (Math.random() - 0.5) * 0.05;
    this.decay = Math.random() * 0.015 + 0.01;
    this.gravity = 0.12;
  }

  update() {
    this.x += this.vx;
    this.vy += this.gravity;
    this.y += this.vy;
    this.alpha -= this.decay;
    this.rotation += this.rotSpeed;
  }

  draw() {
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.alpha);
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rotation);
    ctx.font = `${Math.floor(this.scale * 32)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.emoji, 0, 0);
    ctx.restore();
  }
}

function spawnEmojiBurst(emoji) {
  const startX = canvas.width / 2;
  const startY = canvas.height - 30;
  const count = 15;
  for (let i = 0; i < count; i++) {
    particles.push(new EmojiParticle(emoji, startX, startY));
  }
  sound.reaction();
}

function updateParticles() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.update();
    if (p.alpha <= 0) {
      particles.splice(i, 1);
    } else {
      p.draw();
    }
  }
  requestAnimationFrame(updateParticles);
}
requestAnimationFrame(updateParticles);

// ----------------------------------------------------
// 3. Lobby Customization Events
// ----------------------------------------------------
avatarSelector.addEventListener('click', (e) => {
  if (e.target.classList.contains('avatar-btn')) {
    document.querySelectorAll('.avatar-btn').forEach(btn => btn.classList.remove('active'));
    e.target.classList.add('active');
    myAvatar = e.target.dataset.avatar;
    sound.click();
  }
});

gameSelectorGrid.addEventListener('click', (e) => {
  const btn = e.target.closest('.game-select-btn');
  if (btn) {
    document.querySelectorAll('.game-select-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    myGameType = btn.dataset.game;
    sound.click();
  }
});

function getProfileData() {
  const name = inputPlayerName.value.trim();
  return { name };
}

function validateProfile() {
  const profile = getProfileData();
  if (!profile.name) {
    alert('Please enter your nickname!');
    inputPlayerName.focus();
    return false;
  }
  myPlayerName = profile.name;
  return true;
}

btnCopyCode.addEventListener('click', () => {
  if (navigator.clipboard) {
    navigator.clipboard.writeText(currentRoomCode).then(() => {
      btnCopyCode.textContent = '✅ Copied';
      sound.click();
      setTimeout(() => { btnCopyCode.textContent = '📋 Copy'; }, 2000);
    });
  } else {
    const textArea = document.createElement("textarea");
    textArea.value = currentRoomCode;
    document.body.appendChild(textArea);
    textArea.select();
    try {
      document.execCommand('copy');
      btnCopyCode.textContent = '✅ Copied';
      setTimeout(() => { btnCopyCode.textContent = '📋 Copy'; }, 2000);
    } catch (err) {
      alert("Failed to copy code.");
    }
    document.body.removeChild(textArea);
  }
});

btnLeaveWaiting.addEventListener('click', () => {
  sound.click();
  window.location.reload();
});

btnQuitGame.addEventListener('click', () => {
  sound.click();
  if (confirm('Are you sure you want to quit?')) {
    window.location.reload();
  }
});

btnExit.addEventListener('click', () => {
  sound.click();
  window.location.reload();
});

// ----------------------------------------------------
// 4. Create & Join Room Sockets
// ----------------------------------------------------
btnCreateRoom.addEventListener('click', () => {
  sound.click();
  if (!validateProfile()) return;

  socket.emit('createRoom', {
    playerName: myPlayerName,
    avatar: myAvatar,
    gameType: myGameType
  });
});

btnJoinRoom.addEventListener('click', () => {
  sound.click();
  if (!validateProfile()) return;

  const code = inputRoomCode.value.trim().toUpperCase();
  if (code.length !== 5) {
    alert('Enter a valid 5-letter Room Code.');
    inputRoomCode.focus();
    return;
  }

  socket.emit('joinRoom', {
    code,
    playerName: myPlayerName,
    avatar: myAvatar
  });
});

// ----------------------------------------------------
// 5. Game Screen Navigation
// ----------------------------------------------------
function showScreen(screenId) {
  document.querySelectorAll('.screen').forEach(scr => scr.classList.remove('active'));
  document.getElementById(screenId).classList.add('active');
}

// Update VS Card UI
function updateMatchupCards(players) {
  playersList = players;
  const p1 = players[0];
  const p2 = players[1];

  // P1 Card
  p1Card.querySelector('.player-avatar').textContent = p1.avatar;
  p1Card.querySelector('.player-name').textContent = p1.name;
  
  if (p1.id === socket.id) {
    myPlayerSymbol = p1.symbol;
  }

  // P2 Card
  if (p2) {
    p2Card.querySelector('.player-avatar').textContent = p2.avatar;
    p2Card.querySelector('.player-name').textContent = p2.name;
    
    if (p2.id === socket.id) {
      myPlayerSymbol = p2.symbol;
    }
  } else {
    p2Card.querySelector('.player-avatar').textContent = '❓';
    p2Card.querySelector('.player-name').textContent = 'Waiting...';
  }
}

// Update turn bar message
function updateTurnStatus(nextPlayerIndex) {
  const activePlayer = playersList[nextPlayerIndex];
  currentTurnSymbol = activePlayer.symbol;

  if (nextPlayerIndex === 0) {
    p1Card.classList.add('active');
    p2Card.classList.remove('active');
  } else {
    p2Card.classList.add('active');
    p1Card.classList.remove('active');
  }

  if (activePlayer.id === socket.id) {
    turnMessage.textContent = 'Your Turn! ⚡';
    turnMessage.style.color = 'var(--gold)';
    inventoryShelf.classList.remove('hidden');
  } else {
    turnMessage.textContent = `Waiting for ${activePlayer.name}...`;
    turnMessage.style.color = 'var(--text-secondary)';
    inventoryShelf.classList.add('hidden');
  }
}

// ----------------------------------------------------
// 6. GOBBLE DUEL ENGINE
// ----------------------------------------------------
function initGobbleBoard() {
  gobbleBoard.innerHTML = '';
  selectedPieceSize = null;
  document.querySelectorAll('.inventory-btn').forEach(btn => {
    btn.classList.remove('selected');
    btn.classList.remove('p-saffron');
    btn.classList.remove('p-emerald');
  });

  // Create 3x3 cells
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const cell = document.createElement('div');
      cell.classList.add('gobble-cell');
      cell.dataset.row = r;
      cell.dataset.col = c;
      
      cell.addEventListener('click', () => {
        handleGobbleCellClick(r, c);
      });

      gobbleBoard.appendChild(cell);
    }
  }
}

// Select size from inventory
inventoryShelf.addEventListener('click', (e) => {
  if (currentTurnSymbol !== myPlayerSymbol) return; // Not my turn

  const btn = e.target.closest('.inventory-btn');
  if (!btn || btn.disabled) return;

  sound.click();
  document.querySelectorAll('.inventory-btn').forEach(b => {
    b.classList.remove('selected');
    b.classList.remove('p-saffron');
    b.classList.remove('p-emerald');
  });

  selectedPieceSize = parseInt(btn.dataset.size);
  btn.classList.add('selected');
  if (myPlayerSymbol === 1) {
    btn.classList.add('p-saffron');
  } else {
    btn.classList.add('p-emerald');
  }

  // Visual helper highlights on cells that can be gobbled by this size
  highlightValidGobbles(selectedPieceSize);
});

function highlightValidGobbles(size) {
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const cell = gobbleBoard.querySelector(`[data-row="${r}"][data-col="${c}"]`);
      if (!cell) continue;

      const stack = boardState[r][c];
      cell.classList.remove('highlight');

      if (stack.length === 0) {
        cell.classList.add('highlight');
      } else {
        const topPiece = stack[stack.length - 1];
        if (topPiece.size < size) {
          cell.classList.add('highlight');
        }
      }
    }
  }
}

function clearGobbleHighlights() {
  document.querySelectorAll('.gobble-cell').forEach(cell => {
    cell.classList.remove('highlight');
  });
}

function handleGobbleCellClick(row, col) {
  if (currentTurnSymbol !== myPlayerSymbol) return;
  if (!selectedPieceSize) {
    // Alert nicely or play error blip
    sound.click();
    alert('Please select a piece size from your inventory first!');
    return;
  }

  socket.emit('makeMove', {
    code: currentRoomCode,
    size: selectedPieceSize,
    row,
    col
  });

  selectedPieceSize = null;
  document.querySelectorAll('.inventory-btn').forEach(b => {
    b.classList.remove('selected');
    b.classList.remove('p-saffron');
    b.classList.remove('p-emerald');
  });
  clearGobbleHighlights();
}

function renderGobbleBoard(board, winningCells = []) {
  boardState = board;

  // Clean elements
  document.querySelectorAll('.gobble-piece').forEach(p => p.remove());

  // Loop board
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const stack = board[r][c];
      if (stack && stack.length > 0) {
        // Render top piece
        const topPiece = stack[stack.length - 1];
        const cell = gobbleBoard.querySelector(`[data-row="${r}"][data-col="${c}"]`);
        if (cell) {
          const piece = document.createElement('div');
          piece.classList.add('gobble-piece');
          piece.classList.add(`size-${topPiece.size}`);
          
          if (topPiece.player === 1) {
            piece.classList.add('saffron-piece');
          } else {
            piece.classList.add('emerald-piece');
          }

          // Check win highlight
          const isWin = winningCells.some(cellPos => cellPos[0] === r && cellPos[1] === c);
          if (isWin) {
            piece.classList.add('winning-cell');
          }

          cell.appendChild(piece);
        }
      }
    }
  }
}

function updateInventories(inventories) {
  const myInventory = inventories[myPlayerSymbol - 1];
  
  // Update badge quantities
  const countSmall = document.getElementById('count-small');
  const countMedium = document.getElementById('count-medium');
  const countLarge = document.getElementById('count-large');

  countSmall.textContent = myInventory[1];
  countMedium.textContent = myInventory[2];
  countLarge.textContent = myInventory[3];

  // Disable buttons with 0 count
  const btnSmall = document.querySelector('.inventory-btn[data-size="1"]');
  const btnMedium = document.querySelector('.inventory-btn[data-size="2"]');
  const btnLarge = document.querySelector('.inventory-btn[data-size="3"]');

  btnSmall.disabled = myInventory[1] <= 0;
  btnMedium.disabled = myInventory[2] <= 0;
  btnLarge.disabled = myInventory[3] <= 0;
}

// ----------------------------------------------------
// 7. TUG OF TAP BATTLE ENGINE
// ----------------------------------------------------
btnTapwarTrigger.addEventListener('click', () => {
  sound.tapwarClick();
  socket.emit('tapwarTap', { code: currentRoomCode });
  
  // Small local reaction burst for juicy feedback
  btnTapwarTrigger.style.transform = 'scale(0.92)';
  setTimeout(() => { btnTapwarTrigger.style.transform = 'none'; }, 50);
});

// Touchstart support for quick tapping on phones
btnTapwarTrigger.addEventListener('touchstart', (e) => {
  e.preventDefault(); // Stop click emulation
  sound.tapwarClick();
  socket.emit('tapwarTap', { code: currentRoomCode });
  btnTapwarTrigger.style.transform = 'scale(0.92)';
  setTimeout(() => { btnTapwarTrigger.style.transform = 'none'; }, 50);
});

function renderTapwarField(tapPosition) {
  // Saffron (P1) width matches tapPosition
  // Emerald (P2) width matches (100 - tapPosition)
  p1Side.style.width = `${tapPosition}%`;
  p2Side.style.width = `${100 - tapPosition}%`;
  tapwarDivider.style.left = `${tapPosition}%`;

  // Update labels if needed
  p1Side.querySelector('.side-player-tag').textContent = playersList[0].name;
  if (playersList[1]) {
    p2Side.querySelector('.side-player-tag').textContent = playersList[1].name;
  }
}

// ----------------------------------------------------
// 8. Chat Sockets & Messages
// ----------------------------------------------------
chatForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const msg = chatInput.value.trim();
  if (!msg) return;

  socket.emit('chatMessage', { code: currentRoomCode, message: msg });
  chatInput.value = '';
  sound.click();
});

greetingsBar.addEventListener('click', (e) => {
  if (e.target.classList.contains('greet-btn')) {
    const greeting = e.target.dataset.greet;
    socket.emit('chatMessage', { code: currentRoomCode, message: greeting });
    sound.click();
  }
});

function appendChatMessage(sender, symbol, msg) {
  const msgDiv = document.createElement('div');
  msgDiv.classList.add('chat-msg');
  if (symbol === 1) {
    msgDiv.classList.add('saffron-msg');
  } else {
    msgDiv.classList.add('emerald-msg');
  }

  msgDiv.innerHTML = `
    <span class="sender-name">${sender}</span>
    <span class="msg-content">${escapeHTML(msg)}</span>
  `;

  chatMessagesBox.appendChild(msgDiv);
  chatMessagesBox.scrollTop = chatMessagesBox.scrollHeight;
}

function escapeHTML(str) {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

// ----------------------------------------------------
// 9. Emoji Bursts
// ----------------------------------------------------
document.querySelectorAll('.emoji-react-btn').forEach(btn => {
  btn.addEventListener('click', (e) => {
    const emoji = e.target.dataset.emoji;
    socket.emit('emojiReaction', { code: currentRoomCode, emoji });
    sound.click();
  });
});

// Rematch click
btnRematch.addEventListener('click', () => {
  sound.click();
  socket.emit('requestRematch', { code: currentRoomCode });
  btnRematch.disabled = true;
  btnRematch.textContent = 'Voted Rematch';
  rematchVoteStatus.classList.remove('hidden');
  rematchVoteStatus.textContent = 'Waiting for opponent...';
});

// ----------------------------------------------------
// 10. Socket.io Event Receivers
// ----------------------------------------------------

socket.on('roomCreated', ({ code, room }) => {
  currentRoomCode = code;
  myGameType = room.gameType;
  displayRoomCode.textContent = code;
  
  let formattedGameType = 'Gobble Duel';
  if (room.gameType === 'tapwar') formattedGameType = 'Tug of Tap';
  if (room.gameType === 'chainreaction') formattedGameType = 'Chain Reaction';
  waitingGameMode.textContent = `Game: ${formattedGameType}`;
  
  showScreen('waiting-screen');
  updateMatchupCards(room.players);
});

socket.on('roomJoined', ({ room }) => {
  currentRoomCode = room.code;
  myGameType = room.gameType;
  
  // Set headers
  if (room.gameType === 'gobble') vsGameTitle.textContent = 'GOBBLE';
  else if (room.gameType === 'tapwar') vsGameTitle.textContent = 'TAP WAR';
  else if (room.gameType === 'chainreaction') vsGameTitle.textContent = 'CHAIN BATTLE';
  
  showScreen('game-screen');
  updateMatchupCards(room.players);

  // Setup layouts
  if (myGameType === 'gobble') {
    gobbleArena.classList.remove('hidden');
    tapwarArena.classList.add('hidden');
    chainreactionArena.classList.add('hidden');
    initGobbleBoard();
    renderGobbleBoard(room.board);
    updateInventories([room.players[0].inventory, room.players[1].inventory]);
    updateTurnStatus(room.currentPlayerIndex);
  } else if (myGameType === 'chainreaction') {
    gobbleArena.classList.add('hidden');
    tapwarArena.classList.add('hidden');
    chainreactionArena.classList.remove('hidden');
    initChainBoard();
    renderChainBoard(room.board);
    updateTurnStatus(room.currentPlayerIndex);
  } else {
    gobbleArena.classList.add('hidden');
    tapwarArena.classList.remove('hidden');
    chainreactionArena.classList.add('hidden');
    renderTapwarField(room.tapPosition);
    
    turnMessage.textContent = '🔥 TAP AS FAST AS YOU CAN! 🔥';
    turnMessage.style.color = 'var(--gold)';
    inventoryShelf.classList.add('hidden');
  }

  chatMessagesBox.innerHTML = '<div class="system-message">Game Duel Started! Defeat your opponent.</div>';
  gameStatusBanner.classList.add('hidden');
});

socket.on('errorMsg', (msg) => {
  alert(msg);
});

socket.on('moveMade', ({ board, inventories, nextPlayerIndex, gameType }) => {
  if (gameType === 'gobble') {
    let isGobbleAction = false;
    if (boardState && boardState.length === 3) {
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          if (boardState[r][c].length > 0 && board[r][c].length > boardState[r][c].length) {
            isGobbleAction = true;
            break;
          }
        }
      }
    }

    renderGobbleBoard(board);
    updateInventories(inventories);
    updateTurnStatus(nextPlayerIndex);

    if (isGobbleAction) {
      sound.gobbleEat();
    } else {
      sound.gobblePlace();
    }
  } else if (gameType === 'chainreaction') {
    let isExplosion = false;
    if (boardState && boardState.length === 6) {
      for (let r = 0; r < 6; r++) {
        for (let c = 0; c < 5; c++) {
          if (boardState[r][c] && board[r][c].count < boardState[r][c].count) {
            isExplosion = true;
            break;
          }
        }
      }
    }

    renderChainBoard(board);
    updateTurnStatus(nextPlayerIndex);

    if (isExplosion) {
      sound.chainExplode();
    } else {
      sound.chainPlace();
    }
  }
});

socket.on('tapwarUpdate', ({ tapPosition }) => {
  renderTapwarField(tapPosition);
});

socket.on('gameOver', ({ board, result, gameType }) => {
  if (gameType === 'gobble') {
    renderGobbleBoard(board, result.cells);
    sound.gobblePlace();
  } else if (gameType === 'chainreaction') {
    renderChainBoard(board);
    sound.chainPlace();
  }

  setTimeout(() => {
    gameOverModal.classList.add('active');
    btnRematch.disabled = false;
    btnRematch.textContent = 'Duel Again';
    rematchVoteStatus.classList.add('hidden');

    if (result.winner === 'draw') {
      modalResultEmoji.textContent = '🤝';
      modalTitle.textContent = 'Draw Duel!';
      modalDescription.textContent = 'Incredible tactics. All positions are covered.';
    } else {
      const winnerPlayer = playersList.find(p => p.symbol === result.winner);
      const isMeWinner = winnerPlayer.id === socket.id;

      if (isMeWinner) {
        modalResultEmoji.textContent = '👑';
        modalTitle.textContent = 'Victory!';
        modalDescription.textContent = `Superb! You beat ${playersList.find(p => p.symbol !== result.winner).name} and won the match.`;
        sound.win();
      } else {
        modalResultEmoji.textContent = '💀';
        modalTitle.textContent = 'Defeat!';
        modalDescription.textContent = `${winnerPlayer.name} has claimed victory in this duel.`;
        sound.lose();
      }
    }
  }, 1000);
});

socket.on('chatUpdate', ({ sender, senderSymbol, message }) => {
  appendChatMessage(sender, senderSymbol, message);
});

socket.on('emojiUpdate', ({ senderId, emoji }) => {
  spawnEmojiBurst(emoji);
});

socket.on('rematchRequested', () => {
  rematchVoteStatus.classList.remove('hidden');
  rematchVoteStatus.textContent = 'Opponent requested a Rematch!';
});

socket.on('gameRestarted', ({ room }) => {
  gameOverModal.classList.remove('active');
  
  if (room.gameType === 'gobble') {
    initGobbleBoard();
    renderGobbleBoard(room.board);
    updateInventories([room.players[0].inventory, room.players[1].inventory]);
    updateTurnStatus(room.currentPlayerIndex);
  } else if (room.gameType === 'chainreaction') {
    initChainBoard();
    renderChainBoard(room.board);
    updateTurnStatus(room.currentPlayerIndex);
  } else {
    renderTapwarField(room.tapPosition);
    turnMessage.textContent = '🔥 TAP AS FAST AS YOU CAN! 🔥';
  }

  const sysMsg = document.createElement('div');
  sysMsg.classList.add('system-message');
  sysMsg.textContent = 'Rematch started! Go go go!';
  chatMessagesBox.appendChild(sysMsg);
  chatMessagesBox.scrollTop = chatMessagesBox.scrollHeight;
});

socket.on('opponentDisconnected', ({ msg }) => {
  gameStatusBanner.classList.remove('hidden');
  gameStatusBanner.textContent = msg;
  turnMessage.textContent = 'Match Halted';
  gameOverModal.classList.remove('active');
  inventoryShelf.classList.add('hidden');
});

// ----------------------------------------------------
// 11. CHAIN REACTION CONTROLLER
// ----------------------------------------------------
function initChainBoard() {
  chainBoard.innerHTML = '';
  boardState = Array(6).fill(null).map(() => Array(5).fill(null).map(() => ({ player: null, count: 0 })));

  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 5; c++) {
      const cell = document.createElement('div');
      cell.classList.add('chain-cell');
      cell.dataset.row = r;
      cell.dataset.col = c;
      
      cell.addEventListener('click', () => {
        handleChainCellClick(r, c);
      });

      chainBoard.appendChild(cell);
    }
  }
}

function handleChainCellClick(row, col) {
  if (currentTurnSymbol !== myPlayerSymbol) return; // Not my turn
  sound.click();
  socket.emit('makeMove', { code: currentRoomCode, row, col });
}

function renderChainBoard(board) {
  boardState = board;

  // Clean old atoms
  document.querySelectorAll('.atom-container').forEach(el => el.remove());

  for (let r = 0; r < 6; r++) {
    for (let c = 0; c < 5; c++) {
      const cellData = board[r][c];
      if (cellData && cellData.count > 0) {
        const cell = chainBoard.querySelector(`[data-row="${r}"][data-col="${c}"]`);
        if (cell) {
          const container = document.createElement('div');
          container.classList.add('atom-container');
          container.classList.add(`atom-count-${cellData.count}`);

          for (let i = 0; i < cellData.count; i++) {
            const atom = document.createElement('div');
            atom.classList.add('atom');
            if (cellData.player === 1) {
              atom.classList.add('atom-saffron');
            } else {
              atom.classList.add('atom-emerald');
            }
            container.appendChild(atom);
          }

          cell.appendChild(container);
        }
      }
    }
  }
}
