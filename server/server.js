import express from "express";
import { WebSocketServer } from "ws";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);
app.use(express.static(path.join(__dirname, "../client")));

app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  next();
});
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "../client/index.html"));
});


// --------------------
// ROOM MANAGEMENT
// --------------------
const rooms = new Map(); // roomId -> { clients:Set<ws>, users:Map<ws,user>, history:[] }

function getRoom(roomId) {
  if (!rooms.has(roomId)) {
    rooms.set(roomId, { clients: new Set(), users: new Map(), history: [] });
  }
  return rooms.get(roomId);
}

function broadcast(roomId, data, exclude = null) {
  const msg = JSON.stringify(data);
  const room = rooms.get(roomId);
  if (!room) return;
  for (const client of room.clients) {
    if (client.readyState === 1 && client !== exclude) {
      client.send(msg);
    }
  }
}

function randomColor() {
  const colors = [
    "#e6194b", "#3cb44b", "#ffe119", "#4363d8",
    "#f58231", "#911eb4", "#46f0f0", "#f032e6"
  ];
  return colors[Math.floor(Math.random() * colors.length)];
}

// --------------------
// WEBSOCKET SERVER
// --------------------
const wss = new WebSocketServer({ server });

wss.on("connection", (ws, req) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const roomId = url.searchParams.get("room") || "default";
  const room = getRoom(roomId);

  const userId = Math.random().toString(36).substring(2, 7);
  const user = { id: userId, color: randomColor(), lastActive: Date.now() };

  room.clients.add(ws);
  room.users.set(ws, user);

  console.log(`[SERVER] ${userId} joined room: ${roomId}`);

  // Initial sync to the new client
  ws.send(JSON.stringify({
    action: "INIT_SYNC",
    userId,
    onlineUsers: Array.from(room.users.values()),
    history: room.history
  }));

  // Notify others
  broadcast(roomId, { action: "USER_JOIN", user }, ws);
  broadcast(roomId, { action: "USER_ACTION", text: `${user.id} joined the room` });

  ws.on("message", (msg) => {
    try {
      const data = JSON.parse(msg);
      handleMessage(ws, data, roomId);
    } catch (err) {
      console.error("[SERVER] Invalid JSON:", msg);
    }
  });

  ws.on("close", () => {
    console.log(`[SERVER] ${userId} left ${roomId}`);
    room.clients.delete(ws);
    room.users.delete(ws);
    broadcast(roomId, { action: "USER_LEAVE", userId });
    broadcast(roomId, { action: "USER_ACTION", text: `${userId} left the room` });
  });
});

// --------------------
// MESSAGE HANDLER
// --------------------
function handleMessage(ws, data, roomId) {
  const room = getRoom(roomId);
  const user = room.users.get(ws);
  if (!user) return;

  switch (data.action) {
    // 🧹 Clear canvas
    case "CLEAR_CANVAS":
      room.history = [];
      broadcast(roomId, { action: "CLEAR_CANVAS" });
      broadcast(roomId, { action: "USER_ACTION", text: `${user.id} cleared the canvas` });
      break;

    // 🖱️ Cursor move (light throttling to prevent spam)
    case "CURSOR_MOVE":
      if (Date.now() - (user.lastActive || 0) > 25) {
        user.lastActive = Date.now();
        broadcast(roomId, {
          action: "CURSOR_MOVE",
          userId: user.id,
          x: data.x,
          y: data.y
        }, ws);
      }
      break;

    // 🎨 Color change (optional sync)
    case "USER_COLOR_UPDATE":
      user.color = data.color;
      broadcast(roomId, {
        action: "USER_COLOR_UPDATE",
        userId: user.id,
        color: user.color
      }, ws);
      broadcast(roomId, { action: "USER_ACTION", text: `${user.id} changed color` });
      break;

    // 🧱 Drawing history (optional for global undo/redo)
    case "UPDATE_HISTORY":
      room.history = data.history;
      broadcast(roomId, { action: "UPDATE_HISTORY", history: room.history });
      break;

    // 📝 Text operations
    case "TEXT_CREATE":
    case "TEXT_UPDATE":
    case "TEXT_DELETE":
      broadcast(roomId, data);
      break;

    // 🔄 Undo/Redo
    case "UNDO":
  broadcast(roomId, { action: "UNDO" }, ws);
  break;

case "REDO":
  broadcast(roomId, { action: "REDO" }, ws);
  break;

    
    case "DRAW_SEGMENT":
      broadcast(roomId, {
        action: "DRAW_SEGMENT",
        p1: data.p1,
        p2: data.p2,
        color: data.color,
        width: data.width,
        tool: data.tool
      }, ws);
      break;

    default:
      console.log("[SERVER] Unknown action:", data.action);
  }
}

// --------------------
// START SERVER
// --------------------
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🌐 HTTP → http://localhost:${PORT}`);
  console.log(`🔌 WebSocket → ws://localhost:${PORT}?room=<roomId>`);
});
