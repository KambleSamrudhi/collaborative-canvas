// client/canvas.js
class CanvasManager {
  constructor(canvas, cursorOverlay) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.cursorOverlay = cursorOverlay;
    this.isDrawing = false;
    this.startPoint = null;
    this.currentPath = [];

    this.state = {
      tool: "brush",
      strokeColor: "#000000",
      strokeWidth: 8,
      history: [],
      redoStack: [],
    };

    this.resize();
    window.addEventListener("resize", () => this.resize());
    this.addEventListeners();
  }

  resize() {
    const temp = document.createElement("canvas");
    temp.width = this.canvas.width;
    temp.height = this.canvas.height;
    temp.getContext("2d").drawImage(this.canvas, 0, 0);
    this.canvas.width = this.canvas.clientWidth;
    this.canvas.height = this.canvas.clientHeight;
    this.ctx.drawImage(temp, 0, 0);
  }

  // ======================================================
  // =============== DRAW HELPERS =========================
  // ======================================================

  drawSegment(p1, p2, color, width, tool) {
    const ctx = this.ctx;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.lineWidth = width;
    ctx.globalCompositeOperation =
      tool === "eraser" ? "destination-out" : "source-over";
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
    ctx.globalCompositeOperation = "source-over";
  }

  drawShape(p1, p2, tool, color, width) {
    const ctx = this.ctx;
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    if (tool === "rect") {
      ctx.strokeRect(p1.x, p1.y, p2.x - p1.x, p2.y - p1.y);
    } else if (tool === "circle") {
      const r = Math.sqrt((p2.x - p1.x) ** 2 + (p2.y - p1.y) ** 2);
      ctx.arc(p1.x, p1.y, r, 0, Math.PI * 2);
      ctx.stroke();
    } else if (tool === "line") {
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }
  }

  previewShape(p1, p2, tool) {
    this.redrawFullCanvas();
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = this.state.strokeColor;
    ctx.lineWidth = this.state.strokeWidth;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    if (tool === "rect") {
      ctx.strokeRect(p1.x, p1.y, p2.x - p1.x, p2.y - p1.y);
    } else if (tool === "circle") {
      const r = Math.sqrt((p2.x - p1.x) ** 2 + (p2.y - p1.y) ** 2);
      ctx.arc(p1.x, p1.y, r, 0, Math.PI * 2);
      ctx.stroke();
    } else if (tool === "line") {
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawText(p, text, color, fontSize = this.state.strokeWidth * 3) {
    const ctx = this.ctx;
    ctx.fillStyle = color;
    ctx.font = `${fontSize}px sans-serif`;
    ctx.textBaseline = "top";
    ctx.fillText(text, p.x, p.y);
  }

  getCoords(e) {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  redrawFullCanvas() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    for (const op of this.state.history) {
      if (op.type === "segment") {
        for (let i = 1; i < op.points.length; i++) {
          this.drawSegment(op.points[i - 1], op.points[i], op.color, op.width, op.tool);
        }
      } else if (op.type === "shape") {
        this.drawShape(op.p1, op.p2, op.tool, op.color, op.width);
      } else if (op.type === "text") {
        this.drawText(op.p, op.text, op.color, op.fontSize);
      }
    }
  }

  // ======================================================
  // =============== EVENT HANDLERS =======================
  // ======================================================

  addEventListeners() {
    const start = (e) => {
      e.preventDefault();
      const { x, y } = this.getCoords(e);

      // Handle text tool separately
      if (this.state.tool === "text") {
        const existing = this.findTextAt(x, y);
        if (existing) {
          this.editText(existing);
        } else {
          this.createTextInput(x, y);
        }
        return;
      }

      this.startPoint = { x, y };
      this.isDrawing = true;
      this.currentPath = [this.startPoint];
    };

    const move = (e) => {
      e.preventDefault();
      if (!this.isDrawing) return;
      const { x, y } = this.getCoords(e);
      const tool = this.state.tool;
      if (tool === "brush" || tool === "eraser") {
        const p1 = this.currentPath[this.currentPath.length - 1];
        const p2 = { x, y };
        this.drawSegment(p1, p2, this.state.strokeColor, this.state.strokeWidth, tool);
        this.currentPath.push(p2);
      } else if (tool === "rect" || tool === "circle" || tool === "line") {
        this.previewShape(this.startPoint, { x, y }, tool);
      }

      // Broadcast cursor
      if (window.appState.socketManager?.ws?.readyState === WebSocket.OPEN) {
        window.appState.socketManager.sendMessage("CURSOR_MOVE", { x, y });
      }
    };

    const stop = (e) => {
      e.preventDefault();
      if (!this.isDrawing) return;
      const { x, y } = this.getCoords(e);
      const tool = this.state.tool;

      if (tool === "brush" || tool === "eraser") {
        this.state.history.push({
          type: "segment",
          tool,
          color: this.state.strokeColor,
          width: this.state.strokeWidth,
          points: [...this.currentPath],
        });
      } else if (tool === "rect" || tool === "circle" || tool === "line") {
        this.state.history.push({
          type: "shape",
          tool,
          color: this.state.strokeColor,
          width: this.state.strokeWidth,
          p1: this.startPoint,
          p2: { x, y },
        });
      }

      // Broadcast updated history
      if (window.appState.socketManager?.ws?.readyState === WebSocket.OPEN) {
        window.appState.socketManager.sendMessage("UPDATE_HISTORY", {
          history: this.state.history,
        });
      }

      this.isDrawing = false;
      this.currentPath = [];
      this.startPoint = null;
      this.state.redoStack = [];
      this.redrawFullCanvas();
    };

    this.canvas.addEventListener("mousedown", start);
    this.canvas.addEventListener("mousemove", move);
    window.addEventListener("mouseup", stop);
  }

  // ======================================================
  // =============== TEXT LOGIC ===========================
  // ======================================================

  findTextAt(x, y) {
    return this.state.history.find(
      (op) =>
        op.type === "text" &&
        x >= op.p.x &&
        x <= op.p.x + op.width &&
        y >= op.p.y &&
        y <= op.p.y + op.height
    );
  }

  createTextInput(x, y) {
    const input = document.createElement("input");
    input.type = "text";
    input.placeholder = "Type text...";
    input.style.position = "absolute";
    input.style.left = `${x}px`;
    input.style.top = `${y}px`;
    input.style.font = `${this.state.strokeWidth * 3}px sans-serif`;
    input.style.border = "1px solid #888";
    input.style.padding = "2px 4px";
    input.style.background = "#fff";
    input.style.zIndex = 10;

    document.body.appendChild(input);
    input.focus();

    const commit = () => {
      const text = input.value.trim();
      if (text) {
        const ctx = this.ctx;
        ctx.font = `${this.state.strokeWidth * 3}px sans-serif`;
        const metrics = ctx.measureText(text);
        const height = this.state.strokeWidth * 3;
        const width = metrics.width;

        const textOp = {
          type: "text",
          p: { x, y },
          text,
          color: this.state.strokeColor,
          fontSize: this.state.strokeWidth * 3,
          width,
          height,
        };

        this.state.history.push(textOp);
        this.redrawFullCanvas();

        // Broadcast new text
        if (window.appState.socketManager?.ws?.readyState === WebSocket.OPEN) {
          window.appState.socketManager.sendMessage("TEXT_CREATE", { textOp });
        }
      }
      input.remove();
    };

    input.addEventListener("blur", commit);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") commit();
      if (e.key === "Escape") input.remove();
    });
  }

  editText(textOp) {
    const input = document.createElement("input");
    input.type = "text";
    input.value = textOp.text;
    input.style.position = "absolute";
    input.style.left = `${textOp.p.x}px`;
    input.style.top = `${textOp.p.y}px`;
    input.style.font = `${textOp.fontSize}px sans-serif`;
    input.style.border = "1px solid #888";
    input.style.padding = "2px 4px";
    input.style.background = "#fff";
    input.style.zIndex = 10;

    document.body.appendChild(input);
    input.focus();

    const commit = () => {
      const newText = input.value.trim();
      if (newText !== textOp.text) {
        textOp.text = newText;
        this.redrawFullCanvas();

        // Broadcast text edit
        if (window.appState.socketManager?.ws?.readyState === WebSocket.OPEN) {
          window.appState.socketManager.sendMessage("TEXT_UPDATE", { textOp });
        }
      }
      input.remove();
    };

    input.addEventListener("blur", commit);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") commit();
      if (e.key === "Escape") input.remove();
    });
  }

  // ======================================================
  // =============== UNDO / REDO ==========================
  // ======================================================

  undo() {
    if (this.state.history.length === 0) return;
    const last = this.state.history.pop();
    this.state.redoStack.push(last);
    this.redrawFullCanvas();

    if (window.appState.socketManager?.ws?.readyState === WebSocket.OPEN) {
      window.appState.socketManager.sendMessage("UNDO");
    }
  }

  redo() {
    if (this.state.redoStack.length === 0) return;
    const op = this.state.redoStack.pop();
    this.state.history.push(op);
    this.redrawFullCanvas();

    if (window.appState.socketManager?.ws?.readyState === WebSocket.OPEN) {
      window.appState.socketManager.sendMessage("REDO");
    }
  }

  // ======================================================
  // =============== REMOTE CURSOR UPDATES ================
  // ======================================================

  updateRemoteCursor(userId, x, y, color, label) {
    if (!this.cursorOverlay) return;
    let el = document.getElementById(`cursor-${userId}`);
    if (!el) {
      el = document.createElement("div");
      el.id = `cursor-${userId}`;
      el.className = "remote-cursor";
      el.style.position = "absolute";
      el.style.pointerEvents = "none";
      el.style.zIndex = 20;

      const dot = document.createElement("div");
      dot.style.width = "10px";
      dot.style.height = "10px";
      dot.style.borderRadius = "50%";
      dot.style.background = color || "#000";
      dot.style.boxShadow = `0 0 5px ${color}`;
      dot.className = "cursor-dot";

      const name = document.createElement("div");
      name.textContent = label || userId;
      name.style.fontSize = "10px";
      name.style.color = color || "#000";
      name.style.fontWeight = "bold";
      name.style.textShadow = "0 0 2px white";
      name.className = "cursor-label";

      el.appendChild(dot);
      el.appendChild(name);
      this.cursorOverlay.appendChild(el);
    }

    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
  }
}

window.CanvasManager = CanvasManager;
