// client/websocket.js
class WebSocketManager {
  constructor(url, canvasManager) {
    this.url = url;
    this.canvasManager = canvasManager;
    this.ws = null;
    this.connect();
  }

  connect() {
    this.ws = new WebSocket(this.url);
    this.ws.onopen = () => {
      console.log("✅ Connected to server");
      this.showStatusMessage("Connected!", "info");
    };

    this.ws.onmessage = (e) => this.handle(JSON.parse(e.data));

    this.ws.onclose = () => {
      this.showStatusMessage("Reconnecting...", "error");
      setTimeout(() => this.connect(), 2000);
    };
  }

  // 🔄 Handle messages from server
  handle(data) {
    switch (data.action) {
      // 🔁 Sync full history if needed
      case "FULL_STATE_SYNC":
        this.canvasManager.state.history = data.history;
        this.canvasManager.redrawFullCanvas();
        break;

      // 🧹 Clear canvas for all users
      case "CLEAR_CANVAS":
        console.log("[CLIENT] CLEAR_CANVAS received");
        this.canvasManager.ctx.clearRect(
          0,
          0,
          this.canvasManager.canvas.width,
          this.canvasManager.canvas.height
        );
        this.canvasManager.state.history = [];
        this.showStatusMessage("Canvas cleared!", "action");
        break;

      // 🧠 History updates
      case "UPDATE_HISTORY":
        this.canvasManager.state.history = data.history;
        this.canvasManager.redrawFullCanvas();
        break;

      // 👥 Initial sync when user joins
      case "INIT_SYNC":
        console.log("[CLIENT] Initial user sync");
        window.appState.userId = data.userId;
        window.appState.onlineUsers = new Map();
        data.onlineUsers.forEach((u) =>
          window.appState.onlineUsers.set(u.id, u)
        );
        renderUserList();
        break;

      // ➕ New user joined
      case "USER_JOIN":
        console.log("[CLIENT] User joined:", data.user);
        window.appState.onlineUsers.set(data.user.id, data.user);
        renderUserList();
        break;

      // ➖ User left
      case "USER_LEAVE":
        console.log("[CLIENT] User left:", data.userId);
        window.appState.onlineUsers.delete(data.userId);
        renderUserList();

        // remove their cursor if visible
        const deadCursor = document.getElementById(`cursor-${data.userId}`);
        if (deadCursor) deadCursor.remove();
        break;

      // 🖍️ Live cursor movement
      case "CURSOR_MOVE":
        const user = window.appState.onlineUsers.get(data.userId);
        if (user) {
          this.updateRemoteCursor(data.userId, data.x, data.y, user.color, user.id);
        }
        break;

      // 🆕 User changed their color (optional sync)
      case "USER_COLOR_UPDATE":
        const updatedUser = window.appState.onlineUsers.get(data.userId);
        if (updatedUser) {
          updatedUser.color = data.color;
          renderUserList();
          const cursor = document.getElementById(`cursor-${data.userId}`);
          if (cursor) cursor.style.background = data.color;
        }
        break;

      // ✏️ Collaborative text creation
      case "TEXT_CREATE":
        console.log("[CLIENT] Received TEXT_CREATE:", data.textOp);
        this.canvasManager.state.history.push(data.textOp);
        this.canvasManager.redrawFullCanvas();
        break;

      // 🔤 Collaborative text update
      case "TEXT_UPDATE":
        console.log("[CLIENT] Received TEXT_UPDATE:", data.textOp);
        const existing = this.canvasManager.state.history.find(
          (op) =>
            op.type === "text" &&
            op.p.x === data.textOp.p.x &&
            op.p.y === data.textOp.p.y
        );
        if (existing) {
          existing.text = data.textOp.text;
          this.canvasManager.redrawFullCanvas();
        }
        break;

      // ❌ Text deletion
      case "TEXT_DELETE":
        console.log("[CLIENT] Received TEXT_DELETE:", data.textOp);
        this.canvasManager.state.history = this.canvasManager.state.history.filter(
          (op) =>
            !(
              op.type === "text" &&
              op.p.x === data.textOp.p.x &&
              op.p.y === data.textOp.p.y
            )
        );
        this.canvasManager.redrawFullCanvas();
        break;

        case "DRAW_SEGMENT":
          this.canvasManager.drawSegment(data.p1, data.p2, data.color, data.width, data.tool);
          break;
        
      case "UNDO":
  console.log("[CLIENT] Received global UNDO");
  if (window.appState.canvasManager) {
    const cm = window.appState.canvasManager;
    if (cm.state.history.length > 0) {
      const last = cm.state.history.pop();
      cm.state.redoStack.push(last);
      cm.redrawFullCanvas();
    }
  }
  break;

case "REDO":
  console.log("[CLIENT] Received global REDO");
  if (window.appState.canvasManager) {
    const cm = window.appState.canvasManager;
    if (cm.state.redoStack.length > 0) {
      const op = cm.state.redoStack.pop();
      cm.state.history.push(op);
      cm.redrawFullCanvas();
    }
  }
  break;

      default:
        break;
    }
  }

  // 📨 Send message to server
  sendMessage(action, payload = {}) {
    if (this.ws.readyState === WebSocket.OPEN)
      this.ws.send(JSON.stringify({ action, ...payload }));
  }

  // 👥 Manage remote cursors visually
  updateRemoteCursor(userId, x, y, color, label) {
    const overlay = document.getElementById("cursor-overlay");
    if (!overlay) return;

    let cursorEl = document.getElementById(`cursor-${userId}`);
    if (!cursorEl) {
      cursorEl = document.createElement("div");
      cursorEl.id = `cursor-${userId}`;
      cursorEl.className = "remote-cursor";

      const nameTag = document.createElement("span");
      nameTag.className = "cursor-name";
      nameTag.textContent = label || userId;

      cursorEl.appendChild(nameTag);
      overlay.appendChild(cursorEl);
    }

    // Position + color updates
    cursorEl.style.left = `${x}px`;
    cursorEl.style.top = `${y}px`;
    cursorEl.style.background = color;

    // Auto-fade after inactivity
    clearTimeout(cursorEl.fadeTimeout);
    cursorEl.style.opacity = "1";
    cursorEl.fadeTimeout = setTimeout(() => {
      cursorEl.style.opacity = "0.2";
    }, 3000);
  }

  // 💬 Status message console
  showStatusMessage(text, type = "info") {
    const colors = {
      info: "#0078ff",
      action: "#6c63ff",
      error: "#e63946",
    };
    const consoleDiv = document.getElementById("status-console");
    if (!consoleDiv) return;
    const msg = document.createElement("div");
    msg.className = "status-msg";
    msg.textContent = text;
    msg.style.borderLeft = `4px solid ${colors[type] || "#0078ff"}`;
    consoleDiv.appendChild(msg);
    setTimeout(() => {
      msg.style.opacity = "0";
      msg.style.transition = "opacity 0.6s";
      setTimeout(() => msg.remove(), 600);
    }, 2500);
  }
}

window.WebSocketManager = WebSocketManager;
