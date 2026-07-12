const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();

app.use((req, res, next) => {
  console.log(`Incoming request: ${req.method} ${req.url}`);
  next();
});

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Serve static files from the 'public' directory
app.use(express.static(path.join(__dirname, 'public')));

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Game state storage
const rooms = new Map();

// Helper to generate room code
function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

// Win checking for Gobble Duel
function checkGobbleWin(board) {
  const checkLine = (a, b, c) => {
    if (a.length === 0 || b.length === 0 || c.length === 0) return null;
    const topA = a[a.length - 1];
    const topB = b[b.length - 1];
    const topC = c[c.length - 1];
    if (topA.player === topB.player && topB.player === topC.player) {
      return topA.player;
    }
    return null;
  };

  // Horizontal lines
  for (let r = 0; r < 3; r++) {
    const winnerSymbol = checkLine(board[r][0], board[r][1], board[r][2]);
    if (winnerSymbol) return { winner: winnerSymbol, line: [[r, 0], [r, 1], [r, 2]] };
  }

  // Vertical lines
  for (let c = 0; c < 3; c++) {
    const winnerSymbol = checkLine(board[0][c], board[1][c], board[2][c]);
    if (winnerSymbol) return { winner: winnerSymbol, line: [[0, c], [1, c], [2, c]] };
  }

  // Diagonals
  let winnerSymbol = checkLine(board[0][0], board[1][1], board[2][2]);
  if (winnerSymbol) return { winner: winnerSymbol, line: [[0, 0], [1, 1], [2, 2]] };

  winnerSymbol = checkLine(board[0][2], board[1][1], board[2][0]);
  if (winnerSymbol) return { winner: winnerSymbol, line: [[0, 2], [1, 1], [2, 0]] };

  return null;
}

io.on('connection', (socket) => {
  console.log(`User connected: ${socket.id}`);

  // 1. Create Room
  socket.on('createRoom', ({ playerName, avatar, gameType }) => {
    let code = generateRoomCode();
    while (rooms.has(code)) {
      code = generateRoomCode();
    }

    const room = {
      code,
      gameType, // 'gobble', 'tapwar', or 'chainreaction'
      players: [
        {
          id: socket.id,
          name: playerName,
          avatar,
          symbol: 1, // Saffron / P1
          inventory: { 1: 2, 2: 2, 3: 2 } // 2 Small, 2 Medium, 2 Large
        }
      ],
      // Board initialized based on game type
      board: gameType === 'chainreaction' ?
        Array(6).fill(null).map(() => Array(5).fill(null).map(() => ({ player: null, count: 0 }))) :
        Array(3).fill(null).map(() => Array(3).fill(null).map(() => [])),
      playersHasMoved: [false, false],
      currentPlayerIndex: 0,
      status: 'waiting',
      rematchVotes: new Set(),
      // Tapwar position: 50 is middle (starts at 50, range 0 - 100)
      tapPosition: 50
    };

    rooms.set(code, room);
    socket.join(code);
    socket.emit('roomCreated', { code, room });
    console.log(`Room created: ${code} for game ${gameType} by ${playerName}`);
  });

  // 2. Join Room
  socket.on('joinRoom', ({ code, playerName, avatar }) => {
    const cleanCode = code.trim().toUpperCase();
    const room = rooms.get(cleanCode);

    if (!room) {
      socket.emit('errorMsg', 'Room not found. Please check the code.');
      return;
    }

    if (room.players.length >= 2) {
      socket.emit('errorMsg', 'Room is already full.');
      return;
    }

    const newPlayer = {
      id: socket.id,
      name: playerName,
      avatar,
      symbol: 2, // Emerald / P2
      inventory: { 1: 2, 2: 2, 3: 2 }
    };

    room.players.push(newPlayer);
    room.status = 'playing';
    
    // Reset room state
    if (room.gameType === 'chainreaction') {
      room.board = Array(6).fill(null).map(() => Array(5).fill(null).map(() => ({ player: null, count: 0 })));
      room.playersHasMoved = [false, false];
    } else {
      room.board = Array(3).fill(null).map(() => Array(3).fill(null).map(() => []));
    }
    room.currentPlayerIndex = 0;
    room.tapPosition = 50;
    room.rematchVotes.clear();

    socket.join(cleanCode);
    io.to(cleanCode).emit('roomJoined', { room });
    console.log(`Player ${playerName} joined room: ${cleanCode}`);
  });

  // 3. Make Move (Gobble Duel & Chain Reaction)
  socket.on('makeMove', ({ code, size, row, col }) => {
    const room = rooms.get(code);
    if (!room || room.status !== 'playing') return;

    if (room.gameType === 'gobble') {
      const currentPlayer = room.players[room.currentPlayerIndex];
      if (currentPlayer.id !== socket.id) return; // Not their turn

      // Validate size and inventory
      const pieceSize = parseInt(size);
      if (isNaN(pieceSize) || pieceSize < 1 || pieceSize > 3) return;

      if (currentPlayer.inventory[pieceSize] <= 0) {
        socket.emit('invalidMove', 'You do not have any pieces of this size remaining!');
        return;
      }

      const cellStack = room.board[row][col];
      // Check if gobbling is valid (cell empty or top piece is smaller)
      if (cellStack.length > 0) {
        const topPiece = cellStack[cellStack.length - 1];
        if (topPiece.size >= pieceSize) {
          socket.emit('invalidMove', 'Cannot place here! You must gobble a smaller piece.');
          return;
        }
      }

      // Place the piece
      cellStack.push({ player: currentPlayer.symbol, size: pieceSize });
      currentPlayer.inventory[pieceSize]--;

      // Check game end conditions
      const gameResult = checkGobbleWin(room.board);
      if (gameResult) {
        room.status = 'ended';
        io.to(code).emit('gameOver', {
          board: room.board,
          inventories: [room.players[0].inventory, room.players[1].inventory],
          result: { winner: gameResult.winner, cells: gameResult.line },
          gameType: 'gobble'
        });
        return;
      }

      // Check for draw (both inventories completely empty)
      const p1Empty = Object.values(room.players[0].inventory).every(v => v === 0);
      const p2Empty = Object.values(room.players[1].inventory).every(v => v === 0);
      if (p1Empty && p2Empty) {
        room.status = 'ended';
        io.to(code).emit('gameOver', {
          board: room.board,
          inventories: [room.players[0].inventory, room.players[1].inventory],
          result: { winner: 'draw', cells: [] },
          gameType: 'gobble'
        });
        return;
      }

      // Move succeeded, toggle turn
      room.currentPlayerIndex = room.currentPlayerIndex === 0 ? 1 : 0;
      io.to(code).emit('moveMade', {
        board: room.board,
        inventories: [room.players[0].inventory, room.players[1].inventory],
        nextPlayerIndex: room.currentPlayerIndex,
        gameType: 'gobble'
      });
    } else if (room.gameType === 'chainreaction') {
      const currentPlayer = room.players[room.currentPlayerIndex];
      if (currentPlayer.id !== socket.id) return; // Not their turn

      const r = parseInt(row);
      const c = parseInt(col);
      if (isNaN(r) || r < 0 || r > 5 || isNaN(c) || c < 0 || c > 4) return;

      const cell = room.board[r][c];
      if (cell.player !== null && cell.player !== currentPlayer.symbol) {
        socket.emit('invalidMove', 'You can only place on empty cells or cells you own!');
        return;
      }

      // Add atom
      cell.count++;
      cell.player = currentPlayer.symbol;
      room.playersHasMoved[room.currentPlayerIndex] = true;

      const getCriticalMass = (rowIdx, colIdx) => {
        let limit = 4;
        if (rowIdx === 0 || rowIdx === 5) limit--;
        if (colIdx === 0 || colIdx === 4) limit--;
        return limit;
      };

      // Solver using queue
      const queue = [];
      if (cell.count >= getCriticalMass(r, c)) {
        queue.push([r, c]);
      }

      let safety = 2000;
      while (queue.length > 0 && safety > 0) {
        safety--;
        const [currR, currC] = queue.shift();
        const limit = getCriticalMass(currR, currC);
        
        if (room.board[currR][currC].count < limit) continue;

        const owner = room.board[currR][currC].player;
        room.board[currR][currC].count -= limit;
        if (room.board[currR][currC].count === 0) {
          room.board[currR][currC].player = null;
        }

        const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        for (const [dr, dc] of dirs) {
          const nr = currR + dr;
          const nc = currC + dc;
          if (nr >= 0 && nr <= 5 && nc >= 0 && nc <= 4) {
            room.board[nr][nc].count++;
            room.board[nr][nc].player = owner;
            if (room.board[nr][nc].count >= getCriticalMass(nr, nc)) {
              queue.push([nr, nc]);
            }
          }
        }

        // Check if win condition met during explosions to stop infinite cascades
        if (room.playersHasMoved[0] && room.playersHasMoved[1]) {
          const counts = [0, 0];
          for (let rowIdx = 0; rowIdx < 6; rowIdx++) {
            for (let colIdx = 0; colIdx < 5; colIdx++) {
              if (room.board[rowIdx][colIdx].player === 1) counts[0] += room.board[rowIdx][colIdx].count;
              if (room.board[rowIdx][colIdx].player === 2) counts[1] += room.board[rowIdx][colIdx].count;
            }
          }
          if (counts[0] === 0 || counts[1] === 0) {
            break;
          }
        }
      }

      // Check win condition after explosions
      if (room.playersHasMoved[0] && room.playersHasMoved[1]) {
        const counts = [0, 0];
        for (let rowIdx = 0; rowIdx < 6; rowIdx++) {
          for (let colIdx = 0; colIdx < 5; colIdx++) {
            if (room.board[rowIdx][colIdx].player === 1) counts[0] += room.board[rowIdx][colIdx].count;
            if (room.board[rowIdx][colIdx].player === 2) counts[1] += room.board[rowIdx][colIdx].count;
          }
        }

        if (counts[0] === 0) {
          room.status = 'ended';
          io.to(code).emit('gameOver', {
            board: room.board,
            result: { winner: 2 },
            gameType: 'chainreaction'
          });
          return;
        } else if (counts[1] === 0) {
          room.status = 'ended';
          io.to(code).emit('gameOver', {
            board: room.board,
            result: { winner: 1 },
            gameType: 'chainreaction'
          });
          return;
        }
      }

      // Move succeeded, toggle turn
      room.currentPlayerIndex = room.currentPlayerIndex === 0 ? 1 : 0;
      io.to(code).emit('moveMade', {
        board: room.board,
        nextPlayerIndex: room.currentPlayerIndex,
        gameType: 'chainreaction'
      });
    }
  });

  // 4. Tap Input (Tug of Tap)
  socket.on('tapwarTap', ({ code }) => {
    const room = rooms.get(code);
    if (!room || room.status !== 'playing' || room.gameType !== 'tapwar') return;

    const playerIndex = room.players.findIndex(p => p.id === socket.id);
    if (playerIndex === -1) return;

    const playerSymbol = room.players[playerIndex].symbol;
    
    // Saffron (P1) tap pushes position UP (towards 100)
    // Emerald (P2) tap pushes position DOWN (towards 0)
    const tapPower = 2; // Increments of 2%
    if (playerSymbol === 1) {
      room.tapPosition += tapPower;
    } else {
      room.tapPosition -= tapPower;
    }

    // Clamp boundary
    if (room.tapPosition > 100) room.tapPosition = 100;
    if (room.tapPosition < 0) room.tapPosition = 0;

    io.to(code).emit('tapwarUpdate', { tapPosition: room.tapPosition });

    // Check victory conditions
    if (room.tapPosition >= 100) {
      room.status = 'ended';
      io.to(code).emit('gameOver', {
        result: { winner: 1 },
        gameType: 'tapwar'
      });
    } else if (room.tapPosition <= 0) {
      room.status = 'ended';
      io.to(code).emit('gameOver', {
        result: { winner: 2 },
        gameType: 'tapwar'
      });
    }
  });

  // 5. Chat Messages
  socket.on('chatMessage', ({ code, message }) => {
    const room = rooms.get(code);
    if (!room) return;
    const player = room.players.find(p => p.id === socket.id);
    if (!player) return;

    io.to(code).emit('chatUpdate', {
      sender: player.name,
      senderSymbol: player.symbol,
      message
    });
  });

  // 6. Emoji Reaction Bursts
  socket.on('emojiReaction', ({ code, emoji }) => {
    const room = rooms.get(code);
    if (!room) return;

    io.to(code).emit('emojiUpdate', {
      senderId: socket.id,
      emoji
    });
  });

  // 7. Rematch Handling
  socket.on('requestRematch', ({ code }) => {
    const room = rooms.get(code);
    if (!room || room.status !== 'ended') return;

    room.rematchVotes.add(socket.id);
    socket.to(code).emit('rematchRequested', { voterId: socket.id });

    if (room.rematchVotes.size === room.players.length) {
      // Restart game
      if (room.gameType === 'chainreaction') {
        room.board = Array(6).fill(null).map(() => Array(5).fill(null).map(() => ({ player: null, count: 0 })));
        room.playersHasMoved = [false, false];
      } else {
        room.board = Array(3).fill(null).map(() => Array(3).fill(null).map(() => []));
      }
      room.tapPosition = 50;
      room.status = 'playing';
      room.rematchVotes.clear();
      
      // Reset players inventories
      room.players.forEach(p => {
        p.inventory = { 1: 2, 2: 2, 3: 2 };
      });

      // Random player starts
      room.currentPlayerIndex = Math.floor(Math.random() * 2);
      
      io.to(code).emit('gameRestarted', { room });
    }
  });

  // 8. Disconnection
  socket.on('disconnect', () => {
    console.log(`User disconnected: ${socket.id}`);
    
    for (const [code, room] of rooms.entries()) {
      const playerIndex = room.players.findIndex(p => p.id === socket.id);
      if (playerIndex !== -1) {
        room.players.splice(playerIndex, 1);
        if (room.players.length === 0) {
          rooms.delete(code);
          console.log(`Room ${code} deleted (empty).`);
        } else {
          room.status = 'waiting';
          if (room.gameType === 'chainreaction') {
            room.board = Array(6).fill(null).map(() => Array(5).fill(null).map(() => ({ player: null, count: 0 })));
            room.playersHasMoved = [false, false];
          } else {
            room.board = Array(3).fill(null).map(() => Array(3).fill(null).map(() => []));
          }
          room.tapPosition = 50;
          room.rematchVotes.clear();
          io.to(code).emit('opponentDisconnected', {
            msg: 'Your partner disconnected. Waiting for another player...'
          });
          console.log(`Player left room ${code}. Waiting...`);
        }
        break;
      }
    }
  });
});

const PORT = 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on port ${PORT}`);
});
